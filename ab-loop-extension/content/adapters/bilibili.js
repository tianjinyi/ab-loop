/**
 * B 站适配器：负责在页面里找到主视频、取出标题，并生成稳定的记忆键。
 * 只依赖 DOM 与 URL，不依赖 B 站内部 JS 变量，降低改版失效风险。
 */
(function () {
  'use strict';

  function text(sel) {
    var el = document.querySelector(sel);
    return el && el.textContent ? el.textContent.trim() : '';
  }

  function metaContent(selector) {
    var el = document.querySelector(selector);
    return el && el.content ? el.content.trim() : '';
  }

  function cleanTitle(raw) {
    return String(raw || '')
      .replace(/[_\-|]\s*哔哩哔哩\s*[_-]?\s*bilibili\s*$/i, '')
      .replace(/_哔哩哔哩_bilibili\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var adapter = {
    platform: 'bilibili',

    match: function () {
      return /(^|\.)bilibili\.com$/i.test(location.hostname);
    },

    /** 只在真正的播放页挂载面板，避免首页/频道页误挂 */
    isPlayerPage: function () {
      if (/^player\.bilibili\.com$/i.test(location.hostname)) return true;
      return /\/video\/BV[0-9A-Za-z]+/i.test(location.pathname) ||
        /\/bangumi\/play\//i.test(location.pathname) ||
        /\/list\//i.test(location.pathname);
    },

    /** 记忆键：同一个视频的不同分 P 互不覆盖 */
    getKey: function () {
      var bv = location.pathname.match(/\/video\/(BV[0-9A-Za-z]+)/i);
      if (bv) {
        var p = new URLSearchParams(location.search).get('p') || '1';
        return 'bili:video:' + bv[1].toUpperCase() + ':p' + p;
      }
      var ep = location.pathname.match(/\/bangumi\/play\/(ep\d+)/i);
      if (ep) return 'bili:bangumi:' + ep[1].toLowerCase();
      return 'bili:page:' + location.pathname;
    },

    getTitle: function () {
      var t = text('h1.video-title') || text('.video-title') || text('h1[title]');
      if (!t) t = metaContent('meta[property="og:title"]');
      if (!t) t = document.title;
      if (!t) t = text('h1');
      return cleanTitle(t);
    },

    /**
     * 主视频判定：可见面积 × 播放状态打分。
     * B 站页面可能同时存在悬浮预览、广告、背景视频，不能直接取第一个 video。
     */
    findVideo: function () {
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
    },

    isLive: function (video) {
      if (!video) return false;
      return !isFinite(video.duration);
    }
  };

  window.ABLoopAdapters = window.ABLoopAdapters || [];
  window.ABLoopAdapters.push(adapter);
})();
