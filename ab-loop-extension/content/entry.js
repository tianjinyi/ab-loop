/**
 * 内容脚本入口：负责生命周期、视频重绑定、状态持久化与插件开关。
 * B 站是 SPA，切换视频不会刷新页面，所以用定轮询 + 记忆键变化来发现“换视频了”。
 */
(function () {
  'use strict';

  var adapters = window.ABLoopAdapters || (window.ABLoopAdapter ? [window.ABLoopAdapter] : []);
  var adapter = null;

  for (var i = 0; i < adapters.length; i++) {
    try {
      if (adapters[i].match()) {
        adapter = adapters[i];
        break;
      }
    } catch (e) {}
  }

  if (!adapter) return;
  if (window.__AB_LOOP_STARTED__) return;
  window.__AB_LOOP_STARTED__ = true;
  if (typeof chrome === 'undefined' || !chrome.storage) return;

  var engine = null;
  var overlay = null;
  var key = null;
  var syncTimer = 0;
  var saveTimer = 0;
  var missingSince = 0;

  function storageGet(keys) {
    return new Promise(function (resolve) {
      chrome.storage.local.get(keys, function (res) {
        resolve(res || {});
      });
    });
  }

  function storageSet(obj) {
    return new Promise(function (resolve) {
      chrome.storage.local.set(obj, resolve);
    });
  }

  function storageRemove(k) {
    return new Promise(function (resolve) {
      chrome.storage.local.remove(k, resolve);
    });
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      if (!engine || !key) return;
      var st = engine.getState();
      if (st.a == null && st.b == null) {
        storageRemove(key);
        return;
      }
      var data = {};
      data[key] = {
        a: st.a,
        b: st.b,
        enabled: st.enabled,
        updatedAt: Date.now()
      };
      storageSet(data);
    }, 350);
  }

  async function sync() {
    if (!engine) return;

    if (!adapter.isPlayerPage()) {
      if (overlay) {
        overlay.destroy();
        overlay = null;
        engine.unbind();
        key = null;
      }
      return;
    }

    var video = adapter.findVideo();

    if (!video) {
      if (overlay) {
        if (!missingSince) missingSince = Date.now();
        overlay.showWaiting();
        if (Date.now() - missingSince > 6000) {
          overlay.destroy();
          overlay = null;
          engine.unbind();
          key = null;
        }
      }
      return;
    }
    missingSince = 0;

    if (!overlay) overlay = new window.ABLoopOverlay(engine);

    if (video !== engine.video) {
      engine.bind(video);
      overlay.bindVideo(video);
    }

    if (adapter.isLive(video)) {
      if (engine.enabled) engine.disable();
      overlay.showUnsupported('直播无法设置 A-B 区间');
      return;
    }

    var nextKey = adapter.getKey();
    if (nextKey !== key) {
      key = nextKey;
      var saved = (await storageGet(key))[key];
      engine.applyState(saved || null);
    }

    overlay.setTitle(adapter.getTitle());
    overlay.render();
  }

  function start() {
    if (engine) return;
    engine = new window.ABLoopEngine();
    overlay = null;
    key = null;
    missingSince = 0;

    engine.on('change', scheduleSave);
    sync();
    syncTimer = window.setInterval(sync, 1200);
  }

  function stop() {
    window.clearInterval(syncTimer);
    window.clearTimeout(saveTimer);
    syncTimer = 0;
    if (overlay) overlay.destroy();
    if (engine) engine.unbind();
    overlay = null;
    engine = null;
    key = null;
  }

  async function boot() {
    var res = await storageGet({ settings: { enabled: true } });
    var enabled = !res.settings || res.settings.enabled !== false;
    if (enabled) start();

    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes.settings) return;
      var next = changes.settings.newValue || {};
      var on = next.enabled !== false;
      if (on && !engine) start();
      else if (!on && engine) stop();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
