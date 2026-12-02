/**
 * L1 边界对齐：在用户框选的 A/B 附近，找歌曲真正的起点与终点。
 *
 * 思路：
 *  1. 10ms 一帧算 RMS，平滑后取自适应阈值（噪声底 × 2.5，且不低于整体响度的 1.2%）
 *  2. 起点：在 A 附近找“最安静的静音段”，取它的结束点；终点：取结束后的第一段静音开始点
 *  3. 找不到静音（连续播放/串烧）时用能量突变的 onset 兜底，但置信度低，不自动应用
 *
 * 纯函数，不依赖 WebAudio，方便单测。
 */
(function () {
  'use strict';

  var APPLY_THRESHOLD = 0.5;

  function clamp(v, min, max) {
    return Math.min(Math.max(v, min), max);
  }

  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    var i = Math.floor((sorted.length - 1) * p);
    return sorted[Math.max(0, Math.min(sorted.length - 1, i))];
  }

  function analyze(channel, sampleRate, opts) {
    opts = opts || {};

    var anchorA = opts.anchorA;
    var anchorB = opts.anchorB;
    var maxShift = opts.maxShift || 4;
    var frameSize = Math.max(64, Math.round(sampleRate * 0.025));
    var hop = Math.max(32, Math.round(sampleRate * 0.01));
    var frames = Math.floor((channel.length - frameSize) / hop) + 1;

    var result = {
      start: anchorA,
      end: anchorB,
      startConfidence: 0,
      endConfidence: 0,
      appliedStart: false,
      appliedEnd: false,
      reason: 'none'
    };

    if (!isFinite(anchorA) || !isFinite(anchorB) || anchorB <= anchorA) return result;
    if (frames < 10) {
      result.reason = 'too-short';
      return result;
    }

    var rms = new Float32Array(frames);
    var flux = new Float32Array(frames);
    var prev = 0;

    for (var i = 0; i < frames; i++) {
      var off = i * hop;
      var sum = 0;
      for (var j = 0; j < frameSize; j++) {
        var s = channel[off + j] || 0;
        sum += s * s;
      }
      rms[i] = Math.sqrt(sum / frameSize);
      flux[i] = Math.max(0, rms[i] - prev);
      prev = rms[i];
    }

    // 3 帧滑动平均，抑制单帧毛刺
    var smooth = new Float32Array(frames);
    for (i = 0; i < frames; i++) {
      var from = Math.max(0, i - 1);
      var to = Math.min(frames - 1, i + 1);
      var acc = 0;
      var count = 0;
      for (var k = from; k <= to; k++) {
        acc += rms[k];
        count++;
      }
      smooth[i] = acc / count;
    }

    var sorted = Array.prototype.slice.call(smooth).sort(function (a, b) { return a - b; });
    var noiseFloor = percentile(sorted, 0.02);
    var loud = percentile(sorted, 0.9);
    // 噪声底只作参考，并强制不超过整体响度的 6%，避免把整首歌判成静音
    var threshold = Math.max(0.0015, Math.min(noiseFloor * 2, loud * 0.06));

    var timeOf = function (idx) { return idx * hop / sampleRate; };
    var indexOf = function (sec) { return Math.round(sec * sampleRate / hop); };
    var frameDuration = frameSize / sampleRate;

    // 收集静音段（不足 150ms 的不算）
    var runs = [];
    var runStart = -1;
    var runMin = Infinity;

    for (i = 0; i < frames; i++) {
      if (smooth[i] < threshold) {
        if (runStart < 0) {
          runStart = i;
          runMin = smooth[i];
        } else if (smooth[i] < runMin) {
          runMin = smooth[i];
        }
      } else if (runStart >= 0) {
        var runEnd = i - 1;
        if ((runEnd - runStart + 1) * hop / sampleRate >= 0.15) {
          runs.push({
            start: timeOf(runStart),
            end: timeOf(runEnd) + frameDuration,
            min: runMin,
            depth: (threshold - runMin) / threshold
          });
        }
        runStart = -1;
        runMin = Infinity;
      }
    }
    if (runStart >= 0) {
      var lastEnd = timeOf(frames - 1) + frameDuration;
      if ((frames - runStart) * hop / sampleRate >= 0.15) {
        runs.push({
          start: timeOf(runStart),
          end: lastEnd,
          min: runMin,
          depth: (threshold - runMin) / threshold
        });
      }
    }

    // ---- 起点 ----
    var startPick = null;
    var aFrom = anchorA - maxShift;
    var aTo = anchorA + Math.min(1, maxShift);

    for (i = 0; i < runs.length; i++) {
      var r = runs[i];
      if (r.end < aFrom || r.end > aTo) continue;

      var distance = Math.abs(r.end - anchorA) / maxShift;
      var score = clamp(r.depth, 0, 1) * 2 - distance * 0.35 + Math.min(0.2, (r.end - r.start) * 0.2);
      if (!startPick || score > startPick.score) {
        startPick = { run: r, score: score };
      }
    }

    if (startPick) {
      var start = clamp(startPick.run.end + 0.02, anchorA - maxShift, anchorA + maxShift);
      result.start = start;
      result.startConfidence = clamp(0.55 + startPick.run.depth * 0.35, 0, 0.95);
      result.appliedStart = result.startConfidence >= APPLY_THRESHOLD;
      result.reason = 'silence-start';
    } else {
      // 没有静音：找 A 附近最大的能量上升
      var fFrom = Math.max(1, indexOf(anchorA - 1.5));
      var fTo = Math.min(frames - 2, indexOf(anchorA + 1.2));
      var bestIdx = -1;
      var bestFlux = -1;
      for (i = fFrom; i <= fTo; i++) {
        if (flux[i] > bestFlux) {
          bestFlux = flux[i];
          bestIdx = i;
        }
      }
      if (bestIdx >= 0 && bestFlux > threshold * 0.5) {
        result.start = clamp(timeOf(bestIdx), anchorA - maxShift, anchorA + maxShift);
        result.startConfidence = 0.4;
      }
    }

    // ---- 终点 ----
    var endPick = null;
    var bFrom = anchorB - Math.min(2.5, maxShift);
    var bTo = anchorB + maxShift;

    for (i = 0; i < runs.length; i++) {
      var r2 = runs[i];
      if (r2.start < bFrom || r2.start > bTo) continue;

      var distance2 = Math.abs(r2.start - anchorB) / maxShift;
      var score2 = clamp(r2.depth, 0, 1) * 2 - distance2 * 0.35 + Math.min(0.2, (r2.end - r2.start) * 0.2);
      if (!endPick || score2 > endPick.score) {
        endPick = { run: r2, score: score2 };
      }
    }

    if (endPick) {
      var end = clamp(endPick.run.start - 0.03, anchorB - maxShift, anchorB + maxShift);
      result.end = end;
      result.endConfidence = clamp(0.55 + endPick.run.depth * 0.35, 0, 0.95);
      result.appliedEnd = result.endConfidence >= APPLY_THRESHOLD;
      result.reason = 'silence-end';
    } else {
      var eFrom = Math.max(0, indexOf(anchorB - 1.5));
      var eTo = Math.min(frames - 1, indexOf(anchorB + 0.8));
      var lastLoud = -1;
      for (i = eFrom; i <= eTo; i++) {
        if (smooth[i] > threshold * 1.2) lastLoud = i;
      }
      if (lastLoud >= 0) {
        result.end = clamp(timeOf(lastLoud) + 0.05, anchorB - maxShift, anchorB + maxShift);
        result.endConfidence = 0.4;
      }
    }

    // 兜底保护：区间至少 1 秒，且不能反向
    if (result.end <= result.start + 1) {
      result.start = anchorA;
      result.end = anchorB;
      result.appliedStart = false;
      result.appliedEnd = false;
      result.reason = 'invalid';
    }

    return result;
  }

  window.ABLoopBoundary = { analyze: analyze };
})();
