(function () {
  'use strict';

  var enabledEl = document.getElementById('enabled');
  var collectEl = document.getElementById('collect');
  var clearBtn = document.getElementById('clear');
  var clearSamplesBtn = document.getElementById('clearSamples');
  var sampleCountEl = document.getElementById('sampleCount');
  var statusEl = document.getElementById('status');
  var activateBtn = document.getElementById('activate');
  var siteHintEl = document.getElementById('siteHint');

  var SUPPORTED_HOST = /(^|\.)bilibili\.com$|(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$/i;

  // 手动注入顺序必须与 manifest 的 content_scripts 保持一致
  var INJECT_FILES = [
    'content/adapters/common.js',
    'content/adapters/bilibili.js',
    'content/adapters/youtube.js',
    'content/adapters/generic.js',
    'vendor/lame.min.js',
    'content/core/engine.js',
    'content/core/boundary.js',
    'content/core/exporter.js',
    'content/ui/overlay.js',
    'content/entry.js'
  ];

  var activeTab = null;

  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    activeTab = tabs && tabs[0];

    var url = (activeTab && activeTab.url) || '';
    var host = '';
    try { host = new URL(url).hostname; } catch (e) {}

    if (SUPPORTED_HOST.test(host)) {
      activateBtn.textContent = '当前站点已自动支持';
      activateBtn.disabled = true;
      siteHintEl.textContent = '打开 B 站或 YouTube 的视频播放页，面板会自动出现。';
    } else if (!/^https?:/i.test(url)) {
      activateBtn.textContent = '当前页面不支持';
      activateBtn.disabled = true;
      siteHintEl.textContent = '浏览器内部页面（chrome:// 等）无法注入脚本。';
    } else {
      siteHintEl.textContent = '适用于页面里直接有 video 元素的网站；iframe 内嵌播放器无法识别。';
    }
  });

  activateBtn.addEventListener('click', function () {
    if (!activeTab || activeTab.id == null) return;

    activateBtn.disabled = true;
    activateBtn.textContent = '正在启用…';

    chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: INJECT_FILES }, function () {
      if (chrome.runtime.lastError) {
        activateBtn.disabled = false;
        activateBtn.textContent = '在当前页面启用回溯';
        siteHintEl.textContent = '注入失败：' + chrome.runtime.lastError.message;
        return;
      }

      chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: function () {
          window.setTimeout(function () {
            if (document.getElementById('ab-loop-host')) return;

            var hasVideo = false;
            var videos = document.querySelectorAll('video');
            for (var i = 0; i < videos.length; i++) {
              var v = videos[i];
              if (v.isConnected && v.readyState > 0 && isFinite(v.duration)) {
                hasVideo = true;
                break;
              }
            }
            if (hasVideo) return;

            var tip = document.createElement('div');
            tip.textContent = '回溯：当前页没有可识别的视频，请先播放视频再试';
            tip.style.cssText = 'position:fixed;z-index:2147483647;left:50%;top:20px;transform:translateX(-50%);' +
              'background:rgba(20,22,31,.95);color:#e8eaf2;font:12px/1.6 -apple-system,sans-serif;' +
              'padding:10px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.15);' +
              'box-shadow:0 8px 24px rgba(0,0,0,.5);pointer-events:none;';
            document.documentElement.appendChild(tip);
            window.setTimeout(function () {
              if (tip.parentNode) tip.parentNode.removeChild(tip);
            }, 4000);
          }, 900);
        }
      });

      window.setTimeout(function () { window.close(); }, 120);
    });
  });

  function updateSampleCount() {
    chrome.storage.local.get({ alignSamples: [] }, function (res) {
      var count = (res.alignSamples || []).length;
      sampleCountEl.textContent = count ? '(' + count + ')' : '';
    });
  }

  chrome.storage.local.get({ settings: {} }, function (res) {
    var settings = res.settings || {};
    enabledEl.checked = settings.enabled !== false;
    collectEl.checked = settings.collectSamples !== false;
  });
  updateSampleCount();

  function saveSettings(patch) {
    chrome.storage.local.get({ settings: {} }, function (res) {
      var settings = Object.assign(
        { enabled: true, autoAlign: true, collectSamples: true },
        res.settings || {},
        patch
      );
      chrome.storage.local.set({ settings: settings });
    });
  }

  enabledEl.addEventListener('change', function () {
    saveSettings({ enabled: enabledEl.checked });
    statusEl.textContent = enabledEl.checked ? '已启用' : '已暂停';
  });

  collectEl.addEventListener('change', function () {
    saveSettings({ collectSamples: collectEl.checked });
    statusEl.textContent = collectEl.checked ? '将记录对齐修正样本' : '已停止记录样本';
  });

  clearSamplesBtn.addEventListener('click', function () {
    chrome.storage.local.get({ alignSamples: [] }, function (res) {
      var count = (res.alignSamples || []).length;
      if (!count) {
        statusEl.textContent = '没有可清除的样本';
        return;
      }
      chrome.storage.local.remove('alignSamples', function () {
        updateSampleCount();
        statusEl.textContent = '已清除 ' + count + ' 条对齐样本';
      });
    });
  });

  clearBtn.addEventListener('click', function () {
    chrome.storage.local.get(null, function (all) {
      var keys = Object.keys(all || {}).filter(function (k) {
        return k.indexOf('bili:') === 0 || k.indexOf('yt:') === 0 || k.indexOf('any:') === 0;
      });
      if (!keys.length) {
        statusEl.textContent = '没有可清除的区间记忆';
        return;
      }
      chrome.storage.local.remove(keys, function () {
        statusEl.textContent = '已清除 ' + keys.length + ' 条区间记忆';
      });
    });
  });
})();
