/**
 * 适配器公共工具：主视频打分、标题清洗。
 */
(function () {
  'use strict';

  function pickVideo() {
    var list = document.querySelectorAll('video');
    var best = null;
    var bestScore = -1;

    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (!v.isConnected) continue;

      var rect = v.getBoundingClientRect();
      var style = window.getComputedStyle(v);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (rect.width < 160 || rect.height < 90) continue;

      var score = rect.width * rect.height;
      if (!v.paused) score += 1e8;
      if (!v.muted) score += 1e6;
      if (v.readyState >= 2) score += 1e5;

      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  function meta(selector) {
    var el = document.querySelector(selector);
    return el && el.content ? el.content.trim() : '';
  }

  function cleanTitle(raw) {
    return String(raw || '')
      .replace(/\s*-\s*YouTube\s*$/i, '')
      .replace(/[_\-|]\s*哔哩哔哩\s*[_-]?\s*bilibili\s*$/i, '')
      .replace(/_哔哩哔哩_bilibili\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  window.ABLoopAdapterUtils = {
    pickVideo: pickVideo,
    meta: meta,
    cleanTitle: cleanTitle
  };
})();
