/**
 * 通用站点适配器：只在用户从 popup 手动注入时生效。
 * 依赖页面里直接存在的 <video>；跨域 iframe 内嵌播放器无法访问。
 */
(function () {
  'use strict';

  var utils = window.ABLoopAdapterUtils;

  var adapter = {
    platform: 'generic',

    match: function () {
      return /^https?:/i.test(location.href);
    },

    isPlayerPage: function () {
      return !!utils.pickVideo();
    },

    getKey: function () {
      return 'any:' + location.href.split('#')[0];
    },

    getTitle: function () {
      var t = utils.meta('meta[property="og:title"]') || utils.meta('meta[name="title"]') || document.title;
      return utils.cleanTitle(t);
    },

    findVideo: function () {
      return utils.pickVideo();
    },

    isLive: function (video) {
      if (!video) return false;
      return !isFinite(video.duration);
    }
  };

  window.ABLoopAdapters = window.ABLoopAdapters || [];
  window.ABLoopAdapters.push(adapter);
})();
