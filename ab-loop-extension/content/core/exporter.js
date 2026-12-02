/**
 * 区间导出：把 A→B 的音频录下来并编码成 MP3。
 *
 * 流程：MediaElementSource 分流 → MediaRecorder 录制 webm/opus →
 *      AudioContext 解码成 PCM → lamejs 编码 MP3。
 * 录制是实时的，导出 16 秒片段大约需要 16 秒。
 */
(function () {
  'use strict';

  var graphCache = new WeakMap();

  function getGraph(video) {
    var cached = graphCache.get(video);
    if (cached) return cached;

    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error('当前浏览器不支持 Web Audio');

    var ctx = new Ctx();
    var source = ctx.createMediaElementSource(video);
    var dest = ctx.createMediaStreamDestination();

    // 同时接回扬声器，导出过程中声音不中断
    source.connect(ctx.destination);
    source.connect(dest);

    var graph = { ctx: ctx, source: source, dest: dest };
    graphCache.set(video, graph);
    return graph;
  }

  function waitSeeked(video, target) {
    if (Math.abs(video.currentTime - target) < 0.05) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = function () {
        video.removeEventListener('seeked', done);
        resolve();
      };
      video.addEventListener('seeked', done);
      try {
        video.currentTime = target;
      } catch (e) {
        video.removeEventListener('seeked', done);
        resolve();
      }
      setTimeout(done, 1500);
    });
  }

  function floatTo16(input) {
    var out = new Int16Array(input.length);
    for (var i = 0; i < input.length; i++) {
      var s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  /** 30ms 淡入淡出，避免裁剪点出现爆音 */
  function applyFade(samples, sampleRate) {
    var n = Math.min(Math.floor(sampleRate * 0.03), Math.floor(samples.length / 2));
    for (var i = 0; i < n; i++) {
      var gain = i / n;
      samples[i] *= gain;
      samples[samples.length - 1 - i] *= gain;
    }
  }

  /** 把 AudioBuffer 编码为 MP3 Blob（lamejs） */
  function encodeMp3(audioBuffer, opts) {
    opts = opts || {};
    if (typeof window.lamejs === 'undefined') throw new Error('MP3 编码器未加载');

    var channels = Math.min(2, audioBuffer.numberOfChannels);
    var rate = audioBuffer.sampleRate;
    var first = Math.max(0, Math.floor((opts.start != null ? opts.start : 0) * rate));
    var last = Math.min(
      audioBuffer.length,
      Math.ceil((opts.end != null ? opts.end : audioBuffer.duration) * rate)
    );
    if (last <= first) throw new Error('裁剪区间无效');

    var encoder = new window.lamejs.Mp3Encoder(channels, rate, opts.kbps || 192);
    var leftFull = audioBuffer.getChannelData(0);
    var rightFull = channels > 1 ? audioBuffer.getChannelData(1) : null;
    var left = leftFull.subarray(first, last);
    var right = rightFull ? rightFull.subarray(first, last) : null;

    applyFade(left, rate);
    if (right) applyFade(right, rate);

    var total = left.length;
    var blockSize = 1152 * 20;
    var chunks = [];
    var isCancelled = opts.isCancelled || function () { return false; };

    for (var i = 0; i < total; i += blockSize) {
      if (isCancelled()) throw new Error('已取消导出');

      var end = Math.min(total, i + blockSize);
      var l = floatTo16(left.subarray(i, end));
      var r = right ? floatTo16(right.subarray(i, end)) : null;
      var buf = channels > 1 ? encoder.encodeBuffer(l, r) : encoder.encodeBuffer(l);

      if (buf.length > 0) chunks.push(new Int8Array(buf));
      if (opts.onProgress) opts.onProgress(Math.min(1, end / total), 'encode');
    }

    var tail = encoder.flush();
    if (tail.length > 0) chunks.push(new Int8Array(tail));
    return new Blob(chunks, { type: 'audio/mpeg' });
  }

  function recordRange(video, a, b, opts) {
    var graph = getGraph(video);
    var ctx = graph.ctx;

    if (typeof window.MediaRecorder === 'undefined') {
      throw new Error('当前浏览器不支持音频录制');
    }

    return Promise.resolve()
      .then(function () {
        return ctx.state === 'suspended' ? ctx.resume() : null;
      })
      .then(function () {
        return waitSeeked(video, a);
      })
      .then(function () {
        var mime = window.MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : '';
        var recorder = new window.MediaRecorder(graph.dest.stream, mime ? { mimeType: mime } : undefined);
        var chunks = [];

        recorder.ondataavailable = function (e) {
          if (e.data && e.data.size) chunks.push(e.data);
        };

        var stopped = new Promise(function (resolve) {
          recorder.onstop = function () {
            resolve(new Blob(chunks, { type: 'audio/webm' }));
          };
        });

        recorder.start(250);

        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () {});

        return new Promise(function (resolve, reject) {
          var done = false;

          var finish = function (err) {
            if (done) return;
            done = true;
            video.removeEventListener('timeupdate', onTime);
            window.clearInterval(timer);
            if (err) {
              try { recorder.stop(); } catch (e) {}
              reject(err);
            } else {
              resolve();
            }
          };

          var onTime = function () {
            if (opts.isCancelled && opts.isCancelled()) return finish(new Error('已取消导出'));
            if (!isFinite(video.duration)) return finish(new Error('直播无法导出'));

            var dur = b - a;
            var cur = Math.min(dur, Math.max(0, video.currentTime - a));
            if (opts.onProgress) opts.onProgress(dur > 0 ? cur / dur : 1, 'record');

            if (video.currentTime >= b - 0.02) return finish();
            if (video.ended && b >= video.duration - 0.15) return finish();
          };

          var timer = window.setInterval(function () {
            onTime();
            if (done) return;
            if (video.ended) {
              finish(b >= (video.duration || 0) - 0.15 ? null : new Error('视频已播放结束'));
              return;
            }
            if (video.paused && video.currentTime < b - 0.05) {
              finish(new Error('播放已中断，导出中止'));
            }
          }, 120);

          video.addEventListener('timeupdate', onTime);
          window.setTimeout(function () {
            if (!done) finish(new Error('导出超时'));
          }, (b - a + 30) * 1000);
        }).then(function () {
          try { recorder.stop(); } catch (e) {}
          try { video.pause(); } catch (e) {}
          return stopped;
        });
      });
  }

  async function exportRange(o) {
    var video = o.video;
    if (!video) throw new Error('没有找到视频');
    if (!(o.b > o.a)) throw new Error('A、B 区间无效');

    var autoAlign = !!o.autoAlign;
    var duration = isFinite(video.duration) && video.duration > 0 ? video.duration : o.b;
    var recStart = autoAlign ? Math.max(0, o.a - 3) : o.a;
    var recEnd = autoAlign ? Math.min(duration, o.b + 3) : o.b;
    if (recEnd <= recStart) throw new Error('区间无效');

    var webm = await recordRange(video, recStart, recEnd, o);
    if (o.isCancelled && o.isCancelled()) throw new Error('已取消导出');
    if (o.onProgress) o.onProgress(0, 'decode');

    var graph = getGraph(video);
    var audioBuffer;
    try {
      audioBuffer = await graph.ctx.decodeAudioData(await webm.arrayBuffer());
    } catch (e) {
      throw new Error('音频解码失败，可能是视频无音轨');
    }

    var anchorA = o.a - recStart;
    var anchorB = o.b - recStart;
    var analysis = {
      start: anchorA,
      end: anchorB,
      appliedStart: false,
      appliedEnd: false,
      startConfidence: 0,
      endConfidence: 0,
      reason: 'off'
    };

    if (autoAlign && window.ABLoopBoundary) {
      analysis = window.ABLoopBoundary.analyze(audioBuffer.getChannelData(0), audioBuffer.sampleRate, {
        anchorA: anchorA,
        anchorB: anchorB,
        maxShift: 4
      });
    }

    var cutStart = analysis.appliedStart ? analysis.start : anchorA;
    var cutEnd = analysis.appliedEnd ? analysis.end : anchorB;
    if (cutEnd <= cutStart + 0.5) {
      cutStart = anchorA;
      cutEnd = anchorB;
    }

    var blob = encodeMp3(audioBuffer, {
      kbps: o.kbps,
      start: cutStart,
      end: cutEnd,
      isCancelled: o.isCancelled,
      onProgress: o.onProgress
    });

    return {
      blob: blob,
      raw: { a: o.a, b: o.b },
      refined: { a: recStart + cutStart, b: recStart + cutEnd },
      applied: {
        start: !!analysis.appliedStart && cutStart !== anchorA,
        end: !!analysis.appliedEnd && cutEnd !== anchorB
      },
      confidence: {
        start: analysis.startConfidence,
        end: analysis.endConfidence
      },
      reason: analysis.reason
    };
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(function () {
      if (link.parentElement) link.parentElement.removeChild(link);
      URL.revokeObjectURL(url);
    }, 10000);
  }

  window.ABLoopExporter = {
    exportRange: exportRange,
    encodeMp3: encodeMp3,
    download: download
  };
})();
