/**
 * YouTube 适配器：watch / shorts / embed / live 页面。
 * 优先取播放器内部的 video，避免误选首页预览、广告或推荐位视频。
 */
(function () {
  'use strict';

  var utils = window.ABLoopAdapterUtils;

  function searchParams() {
    try {
      return new URLSearchParams(location.search);
    } catch (e) {
      return { get: function () { return null; } };
    }
  }

  var adapter = {
    platform: 'youtube',

    match: function () {
      return /(^|\.)youtube\.com$/i.test(location.hostname) ||
        /(^|\.)youtube-nocookie\.com$/i.test(location.hostname);
    },

    isPlayerPage: function () {
      var p = location.pathname;
      return /^\/watch\/?$/i.test(p) ||
        /^\/shorts\/[^/]+/i.test(p) ||
        /^\/embed\/[^/]+/i.test(p) ||
        /^\/live\/[^/]+/i.test(p);
    },

    getKey: function () {
      var id = searchParams().get('v');
      if (id) return 'yt:video:' + id;

      var shorts = location.pathname.match(/^\/shorts\/([^/?#]+)/i);
      if (shorts) return 'yt:shorts:' + shorts[1];

      var embed = location.pathname.match(/^\/embed\/([^/?#]+)/i);
      if (embed) return 'yt:embed:' + embed[1];

      var live = location.pathname.match(/^\/live\/([^/?#]+)/i);
      if (live) return 'yt:live:' + live[1];

      return 'yt:page:' + location.pathname;
    },

    getTitle: function () {
      var t = '';
      var el = document.querySelector('h1.ytd-watch-metadata yt-formatted-string') ||
        document.querySelector('#title h1') ||
        document.querySelector('h1.title') ||
        document.querySelector('.ytp-title-link');
      if (el && el.textContent) t = el.textContent;
      if (!t) t = utils.meta('meta[property="og:title"]');
      if (!t) t = document.title;
      return utils.cleanTitle(t);
    },

    findVideo: function () {
      var v = document.querySelector('#movie_player video.html5-main-video') ||
        document.querySelector('#movie_player video') ||
        document.querySelector('ytd-player video') ||
        document.querySelector('video');
      if (v) return v;
      return utils.pickVideo();
    },

    isLive: function (video) {
      if (!video) return false;
      if (!isFinite(video.duration)) return true;
      var badge = document.querySelector('.ytp-live-badge');
      return !!(badge && !badge.hasAttribute('hidden') && badge.offsetParent !== null);
    }
  };

  window.ABLoopAdapters = window.ABLoopAdapters || [];
  window.ABLoopAdapters.push(adapter);
})();
