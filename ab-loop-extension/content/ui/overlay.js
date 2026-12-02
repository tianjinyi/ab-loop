/**
 * 悬浮控制面板（Shadow DOM 隔离）
 * 默认收起为小胶囊，展开后可打点、拖拽、精确输入。全屏时自动迁移到全屏容器内。
 */
(function () {
  'use strict';

  var CSS = [
    ':host{all:initial;}',
    '*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}',
    '.wrap{width:300px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;',
    'font-size:12px;color:#e8eaf2;background:rgba(18,20,30,.93);border:1px solid rgba(120,132,255,.25);',
    'border-radius:12px;box-shadow:0 18px 44px rgba(0,0,0,.45);backdrop-filter:blur(14px);',
    '-webkit-backdrop-filter:blur(14px);overflow:hidden;user-select:none;transition:border-color .2s,box-shadow .2s;}',
    '.wrap.looping{border-color:rgba(110,231,183,.5);box-shadow:0 18px 44px rgba(0,0,0,.45),0 0 0 1px rgba(110,231,183,.18);}',
    '.wrap.flash{box-shadow:0 0 0 2px rgba(110,231,183,.45),0 18px 44px rgba(0,0,0,.45);}',
    '.head{display:flex;align-items:center;justify-content:space-between;padding:9px 10px 9px 12px;',
    'cursor:move;background:rgba(255,255,255,.03);}',
    '.brand{display:flex;align-items:center;gap:7px;font-weight:600;font-size:12px;letter-spacing:.02em;}',
    '.dot{width:7px;height:7px;border-radius:50%;background:linear-gradient(135deg,#6ee7b7,#6c7cff);',
    'box-shadow:0 0 8px rgba(108,124,255,.6);}',
    '.wrap.looping .dot{animation:abpulse 1.6s infinite;}',
    '@keyframes abpulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.78)}}',
    '.icon{width:20px;height:20px;border:none;background:transparent;color:#8b93a8;font-size:14px;line-height:1;',
    'border-radius:4px;cursor:pointer;}',
    '.icon:hover{background:rgba(255,255,255,.1);color:#fff;}',
    '.body{padding:0 12px 12px;}',
    '.title{font-size:12px;color:#d7dcec;line-height:1.45;margin-bottom:2px;white-space:nowrap;overflow:hidden;',
    'text-overflow:ellipsis;}',
    '.meta{display:flex;justify-content:space-between;font-family:ui-monospace,Consolas,monospace;',
    'font-size:10px;color:#8b93a8;}',
    '.meta .cur{color:#c7d2fe;}',
    '.track{position:relative;height:18px;margin:10px 0 6px;cursor:pointer;touch-action:none;}',
    '.track::before{content:"";position:absolute;left:0;right:0;top:50%;height:5px;margin-top:-2.5px;',
    'background:rgba(255,255,255,.14);border-radius:3px;}',
    '.range{position:absolute;top:50%;height:5px;margin-top:-2.5px;border-radius:3px;',
    'background:linear-gradient(90deg,#6ee7b7,#6c7cff);box-shadow:0 0 6px rgba(108,124,255,.35);}',
    '.range.hide{display:none;}',
    '.playhead{position:absolute;top:50%;width:2px;height:14px;margin-top:-7px;background:#fff;border-radius:1px;',
    'box-shadow:0 0 4px rgba(0,0,0,.6);transform:translateX(-1px);}',
    '.handle{position:absolute;top:50%;width:8px;height:16px;margin:-8px 0 0 -4px;border-radius:3px;',
    'cursor:ew-resize;box-shadow:0 1px 4px rgba(0,0,0,.5);}',
    '.handle.a{background:#6ee7b7;}',
    '.handle.b{background:#fca5a5;}',
    '.handle.hide{display:none;}',
    '.row{display:grid;grid-template-columns:18px 1fr 56px;gap:6px;align-items:center;margin-top:6px;}',
    '.badge{width:18px;height:18px;line-height:18px;text-align:center;border-radius:4px;',
    'font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:700;color:#10131c;}',
    '.badge.a{background:#6ee7b7;}',
    '.badge.b{background:#fca5a5;}',
    '.field{width:100%;height:26px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);',
    'border-radius:6px;color:#e8eaf2;font-family:ui-monospace,Consolas,monospace;font-size:11px;',
    'padding:0 7px;outline:none;}',
    '.field:focus{border-color:rgba(108,124,255,.7);background:rgba(255,255,255,.1);}',
    '.field:disabled{opacity:.4;cursor:not-allowed;}',
    '.mini-btn{height:26px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);',
    'color:#c9d0e3;border-radius:6px;font-size:11px;cursor:pointer;font-family:inherit;}',
    '.mini-btn:hover{background:rgba(255,255,255,.1);color:#fff;}',
    '.mini-btn:disabled{opacity:.4;cursor:not-allowed;}',
    '.foot{display:flex;align-items:center;gap:8px;margin-top:10px;}',
    '.toggle{flex:1;height:30px;border:1px solid rgba(255,255,255,.16);border-radius:8px;',
    'background:rgba(255,255,255,.06);color:#dfe4f2;font-size:11px;font-weight:600;cursor:pointer;',
    'font-family:inherit;transition:all .2s;}',
    '.toggle:hover{background:rgba(255,255,255,.12);}',
    '.toggle.on{background:linear-gradient(135deg,#4f46e5,#0e7490);border-color:transparent;color:#fff;}',
    '.toggle:disabled{opacity:.4;cursor:not-allowed;}',
    '.count{font-family:ui-monospace,Consolas,monospace;font-size:10px;color:#8b93a8;min-width:34px;text-align:right;}',
    '.msg{height:14px;margin-top:5px;font-size:10px;color:#fca5a5;opacity:0;transition:opacity .2s;}',
    '.msg.show{opacity:1;}',
    '.msg.ok{color:#6ee7b7;}',
    '.hint{margin-top:2px;font-size:10px;color:#6f788f;text-align:center;letter-spacing:.02em;}',
    '.mini{display:none;position:relative;width:46px;height:46px;align-items:center;justify-content:center;',
    'cursor:pointer;border-radius:50%;transition:transform .15s,box-shadow .2s;}',
    '.mini:hover{transform:scale(1.06);}',
    '.mini-label{font-size:11px;font-weight:700;letter-spacing:.02em;color:#e8eaf2;}',
    '.mini-count{position:absolute;right:-1px;bottom:-1px;min-width:16px;height:16px;padding:0 3px;',
    'border-radius:8px;background:linear-gradient(135deg,#4f46e5,#0e7490);color:#fff;',
    'font-family:ui-monospace,Consolas,monospace;font-size:9px;line-height:16px;text-align:center;',
    'border:2px solid #14161f;}',
    '.mini-count.zero{display:none;}',
    '.wrap.collapsed{width:46px;height:46px;border-radius:50%;overflow:visible;background:rgba(18,20,30,.9);',
    'border-color:rgba(120,132,255,.5);box-shadow:0 10px 26px rgba(0,0,0,.5);}',
    '.wrap.collapsed.looping{border-color:rgba(110,231,183,.75);box-shadow:0 0 0 3px rgba(110,231,183,.16),0 10px 26px rgba(0,0,0,.5);}',
    '.wrap.collapsed .head{display:none;}',
    '.wrap.collapsed .body{display:none;}',
    '.wrap.collapsed .mini{display:flex;}',
    '.export{width:100%;height:26px;margin-top:7px;border:1px dashed rgba(255,255,255,.18);',
    'background:transparent;color:#a9b1c6;font-size:10px;border-radius:7px;cursor:pointer;font-family:inherit;}',
    '.export:hover:not(:disabled){border-color:rgba(108,124,255,.6);color:#c7d2fe;}',
    '.export:disabled{opacity:.4;cursor:not-allowed;}',
    '.export.busy{border-style:solid;border-color:rgba(110,231,183,.55);color:#6ee7b7;}',
    '.auto{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:10px;color:#a9b1c6;cursor:pointer;}',
    '.auto input{width:12px;height:12px;accent-color:#6c7cff;cursor:pointer;}',
    '.auto input:disabled{opacity:.4;cursor:not-allowed;}'
  ].join('');

  var HTML = [
    '<div class="wrap">',
    '  <div class="head" data-ref="head">',
    '    <div class="brand"><span class="dot"></span><span>回溯 · A-B</span></div>',
    '    <button class="icon" data-act="collapse" title="收起">—</button>',
    '  </div>',
    '  <div class="mini" data-act="expand" data-ref="mini" title="展开回溯面板"><span class="mini-label">A-B</span><span class="mini-count zero" data-ref="miniCount">0</span></div>',
    '  <div class="body">',
    '    <div class="title" data-ref="title">正在等待视频…</div>',
    '    <div class="meta"><span data-ref="dur">总时长 --:--</span><span class="cur" data-ref="cur">00:00.0</span></div>',
    '    <div class="track" data-ref="track">',
    '      <div class="range hide" data-ref="range"></div>',
    '      <div class="playhead" data-ref="playhead"></div>',
    '      <div class="handle a hide" data-handle="a" data-ref="handleA" title="拖动调整 A"></div>',
    '      <div class="handle b hide" data-handle="b" data-ref="handleB" title="拖动调整 B"></div>',
    '    </div>',
    '    <div class="row">',
    '      <span class="badge a">A</span>',
    '      <input class="field" data-ref="inputA" data-input="a" placeholder="mm:ss.s" spellcheck="false">',
    '      <button class="mini-btn" data-act="setA">取当前</button>',
    '    </div>',
    '    <div class="row">',
    '      <span class="badge b">B</span>',
    '      <input class="field" data-ref="inputB" data-input="b" placeholder="mm:ss.s" spellcheck="false">',
    '      <button class="mini-btn" data-act="setB">取当前</button>',
    '    </div>',
    '    <div class="foot">',
    '      <button class="toggle" data-act="toggle" data-ref="toggle">开始循环</button>',
    '      <span class="count" data-ref="count">0 次</span>',
    '    </div>',
    '    <label class="auto"><input type="checkbox" data-ref="autoAlign" checked><span>自动对齐首尾</span></label>',
    '    <button class="export" data-act="export" data-ref="exportBtn" title="把 A → B 的音频保存为 MP3">保存区间为 MP3</button>',
    '    <div class="msg" data-ref="msg"></div>',
    '    <div class="hint">[ 设 A　] 设 B　\\ 开关　Shift 跳转</div>',
    '  </div>',
    '</div>'
  ].join('\n');

  function fmt(t) {
    if (t == null || !isFinite(t)) return '--:--';
    t = Math.max(0, t);
    var h = Math.floor(t / 3600);
    var m = Math.floor((t % 3600) / 60);
    var s = t % 60;
    var ss = (s < 10 ? '0' : '') + s.toFixed(1);
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + ss;
    return String(m).padStart(2, '0') + ':' + ss;
  }

  /** 支持 "83.5" / "01:23.5" / "+2" / "-0.4" */
  function parseTime(text, base) {
    if (text == null) return null;
    var str = String(text).trim();
    if (!str) return null;

    var rel = str.match(/^([+-])\s*(\d+(?:\.\d+)?)$/);
    if (rel) {
      if (typeof base !== 'number') return null;
      return base + (rel[1] === '-' ? -1 : 1) * parseFloat(rel[2]);
    }
    if (!/^\d+(\.\d+)?(:[0-5]?\d(\.\d+)?){0,2}$/.test(str)) return null;

    var parts = str.split(':').map(Number);
    for (var i = 0; i < parts.length; i++) {
      if (isNaN(parts[i])) return null;
    }
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  class Overlay {
    constructor(engine) {
      this.engine = engine;
      this.video = null;
      this.collapsed = false;
      this._uiRaf = 0;
      this._msgTimer = 0;
      this._flashTimer = 0;
      this._drag = null;
      this._exporting = false;
      this._cancelExport = false;
      this._suppressExpand = false;

      var self = this;
      this._onEngineChange = function () { self.render(); };
      this._onEngineLoop = function () { self.pulse(); };
      this._onEngineTime = function () { self._renderTime(); };
      this._onEngineFailed = function () { self.toast('播放器拒绝了跳转，已停止循环'); };

      this._build();
      this._bindUi();
      this._bindKeys();
      this._bindFullscreen();
      this._loadSettings();

      engine.on('change', this._onEngineChange);
      engine.on('loop', this._onEngineLoop);
      engine.on('time', this._onEngineTime);
      engine.on('failed', this._onEngineFailed);
    }

    /* ---------- 构建 ---------- */
    _build() {
      var host = document.createElement('div');
      host.id = 'ab-loop-host';
      host.style.cssText = 'all:initial;display:block;position:fixed;z-index:2147483646;right:18px;top:88px;';

      var shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<style>' + CSS + '</style>' + HTML;

      var parent = document.fullscreenElement || document.documentElement;
      parent.appendChild(host);

      this.host = host;
      this.shadow = shadow;
      this.root = shadow.querySelector('.wrap');
      this.refs = {};
      var nodes = shadow.querySelectorAll('[data-ref]');
      for (var i = 0; i < nodes.length; i++) {
        this.refs[nodes[i].dataset.ref] = nodes[i];
      }
    }

    /* ---------- 事件绑定 ---------- */
    _bindUi() {
      var self = this;

      this.root.addEventListener('click', function (e) {
        var actEl = e.target.closest('[data-act]');
        if (!actEl) return;
        var act = actEl.dataset.act;
        if (act === 'collapse') {
          if (!self._exporting) self.setCollapsed(true);
        } else if (act === 'expand') {
          if (self._suppressExpand) self._suppressExpand = false;
          else self.setCollapsed(false);
        } else if (act === 'setA') self.mark('a');
        else if (act === 'setB') self.mark('b');
        else if (act === 'toggle') self.toggle();
        else if (act === 'export') self.exportMp3();
      });

      ['a', 'b'].forEach(function (side) {
        var input = self.refs[side === 'a' ? 'inputA' : 'inputB'];
        input.addEventListener('focus', function () { input.select(); });
        input.addEventListener('change', function () { self.applyInput(side); });
        input.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            self.applyInput(side);
            input.blur();
          } else if (e.key === 'Escape') {
            self.render();
            input.blur();
          }
        });
      });

      this.refs.autoAlign.addEventListener('change', function () {
        self._saveSettings({ autoAlign: self.refs.autoAlign.checked });
      });

      // 拖拽标题栏移动面板
      var head = this.refs.head;
      head.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return;
        var rect = self.host.getBoundingClientRect();
        var startX = e.clientX;
        var startY = e.clientY;
        var left = rect.left;
        var top = rect.top;

        self.host.style.left = left + 'px';
        self.host.style.top = top + 'px';
        self.host.style.right = 'auto';

        var move = function (ev) {
          var nx = Math.min(Math.max(0, left + ev.clientX - startX), window.innerWidth - 90);
          var ny = Math.min(Math.max(0, top + ev.clientY - startY), window.innerHeight - 40);
          self.host.style.left = nx + 'px';
          self.host.style.top = ny + 'px';
        };
        var up = function () {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        e.preventDefault();
      });

      // 时间轴：拖手柄调 A/B，点轨道跳转
      var track = this.refs.track;
      track.addEventListener('pointerdown', function (e) {
        var dur = self.engine.getDuration();
        if (!dur) return;

        var rect = track.getBoundingClientRect();
        var handle = e.target.closest('[data-handle]');
        self._drag = handle ? handle.dataset.handle : null;

        if (!self._drag) {
          var pct0 = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          self.engine.seekTo(pct0 * dur);
        }

        var move = function (ev) {
          if (!self._drag) return;
          var pct = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
          var t = pct * dur;
          if (self._drag === 'a') self.engine.setA(t);
          else self.engine.setB(t);
        };
        var up = function () {
          self._drag = null;
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        e.preventDefault();
      });

      // 收起后可沿屏幕右边缘上下拖动小球
      var mini = this.refs.mini;
      mini.addEventListener('pointerdown', function (e) {
        var startY = e.clientY;
        var startTop = self.host.getBoundingClientRect().top;
        var moved = false;

        var move = function (ev) {
          if (Math.abs(ev.clientY - startY) > 3) moved = true;
          var y = Math.min(Math.max(6, startTop + ev.clientY - startY), window.innerHeight - 52);
          self.host.style.top = y + 'px';
        };
        var up = function () {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          if (moved) self._suppressExpand = true;
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
    }

    _bindKeys() {
      var self = this;
      this._onKey = function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (self._exporting) return;

        var path = e.composedPath ? e.composedPath() : [e.target];
        var first = path[0];
        if (first && (first.tagName === 'INPUT' || first.tagName === 'TEXTAREA' || first.isContentEditable)) return;

        if (!self.video) return;

        if (e.code === 'BracketLeft') {
          e.preventDefault();
          e.stopPropagation();
          if (e.shiftKey) self.jumpTo('a');
          else self.mark('a');
        } else if (e.code === 'BracketRight') {
          e.preventDefault();
          e.stopPropagation();
          if (e.shiftKey) self.jumpTo('b');
          else self.mark('b');
        } else if (e.code === 'Backslash') {
          e.preventDefault();
          e.stopPropagation();
          self.toggle();
        }
      };
      document.addEventListener('keydown', this._onKey, true);
    }

    _bindFullscreen() {
      var self = this;
      this._onFullscreen = function () {
        var parent = document.fullscreenElement || document.documentElement;
        if (self.host && self.host.parentElement !== parent) parent.appendChild(self.host);
      };
      document.addEventListener('fullscreenchange', this._onFullscreen);
    }

    /* ---------- 对外 API ---------- */
    bindVideo(video) {
      if (this.video === video) return;
      this._unbindVideo();
      this.video = video;
      if (!video) return;

      var self = this;
      this._onTimeUpdate = function () { self._renderTime(); };
      this._onPlay = function () { self._startUiLoop(); };
      this._onMeta = function () {
        self.render();
      };

      video.addEventListener('timeupdate', this._onTimeUpdate);
      video.addEventListener('seeked', this._onTimeUpdate);
      video.addEventListener('play', this._onPlay);
      video.addEventListener('pause', this._onTimeUpdate);
      video.addEventListener('loadedmetadata', this._onMeta);

      this._startUiLoop();
      this.render();
    }

    setTitle(title) {
      if (!this.refs) return;
      this.refs.title.textContent = title || '未识别到视频';
      this.refs.title.title = title || '';
    }

    setCollapsed(value) {
      if (!this.host) return;
      this.collapsed = !!value;
      this.root.classList.toggle('collapsed', this.collapsed);

      if (this.collapsed) {
        var rect = this.host.getBoundingClientRect();
        var top = Math.min(Math.max(8, rect.top), window.innerHeight - 54);
        this.host.style.left = 'auto';
        this.host.style.right = '8px';
        this.host.style.top = top + 'px';
        this._stopUiLoop();
      } else {
        var currentTop = parseFloat(this.host.style.top) || 88;
        var maxTop = Math.max(8, window.innerHeight - 320);
        this.host.style.top = Math.min(currentTop, maxTop) + 'px';
        this.host.style.left = 'auto';
        this.host.style.right = '8px';
        this.render();
        this._startUiLoop();
      }
    }

    showWaiting() {
      this.showUnsupported('正在等待视频…');
      if (this.refs) this.refs.dur.textContent = '总时长 --:--';
    }

    showUnsupported(text) {
      if (!this.refs) return;
      this.setTitle(text);
      this.refs.inputA.disabled = true;
      this.refs.inputB.disabled = true;
      this.refs.toggle.disabled = true;
      this.refs.handleA.classList.add('hide');
      this.refs.handleB.classList.add('hide');
      this.refs.range.classList.add('hide');
    }

    pulse() {
      this.root.classList.add('flash');
      window.clearTimeout(this._flashTimer);
      this._flashTimer = window.setTimeout(function () {
        this.root.classList.remove('flash');
      }.bind(this), 320);
      this.render();
    }

    destroy() {
      document.removeEventListener('keydown', this._onKey, true);
      document.removeEventListener('fullscreenchange', this._onFullscreen);
      if (this.engine) {
        this.engine.off('change', this._onEngineChange);
        this.engine.off('loop', this._onEngineLoop);
        this.engine.off('time', this._onEngineTime);
        this.engine.off('failed', this._onEngineFailed);
      }
      this._unbindVideo();
      this._stopUiLoop();
      window.clearTimeout(this._msgTimer);
      window.clearTimeout(this._flashTimer);
      if (this.host && this.host.parentElement) this.host.parentElement.removeChild(this.host);
      this.host = null;
      this.shadow = null;
      this.root = null;
      this.refs = null;
    }

    /* ---------- 用户动作 ---------- */
    mark(side) {
      if (this.collapsed) this.setCollapsed(false);
      var v = this.video;
      if (!v) return this.toast('还没有找到视频');
      var dur = this.engine.getDuration();
      if (!dur) return this.toast('视频时长还未加载');

      if (side === 'a') {
        this.engine.setA(v.currentTime);
        this.toast('A = ' + fmt(v.currentTime), 'ok');
      } else {
        var r = this.engine.setB(v.currentTime);
        if (!r.ok) this.toast(r.reason === 'noA' ? '请先设置 A 点' : 'B 必须大于 A');
        else this.toast('B = ' + fmt(v.currentTime), 'ok');
      }
    }

    toggle() {
      var st = this.engine.getState();
      if (st.a == null || st.b == null) return this.toast('请先设置 A 与 B');
      this.engine.toggle();
      if (this.engine.getState().enabled) this.toast('已开始循环', 'ok');
    }

    jumpTo(side) {
      var t = side === 'a' ? this.engine.a : this.engine.b;
      if (t == null) return this.toast('还没有设置 ' + side.toUpperCase());
      this.engine.seekTo(t);
    }

    applyInput(side) {
      var input = this.refs[side === 'a' ? 'inputA' : 'inputB'];
      var base = side === 'a' ? this.engine.a : this.engine.b;
      var value = parseTime(input.value, base == null ? undefined : base);

      if (value == null) {
        this.toast('时间格式不对，例如 03:12.4');
        this.render();
        return;
      }

      if (side === 'a') {
        this.engine.setA(value);
      } else {
        var r = this.engine.setB(value);
        if (!r.ok) {
          this.toast(r.reason === 'noA' ? '请先设置 A 点' : 'B 必须大于 A');
          this.render();
        }
      }
    }

    async exportMp3() {
      if (this._exporting) {
        this._cancelExport = true;
        this._setExportUi('正在取消…');
        return;
      }

      var st = this.engine.getState();
      if (!this.video) return this.toast('还没有找到视频');
      if (st.a == null || st.b == null) return this.toast('请先设置 A 与 B');
      if (!this.engine.getDuration()) return this.toast('视频时长还未加载');
      if (!window.ABLoopExporter) return this.toast('导出模块未加载');

      var self = this;
      var wasEnabled = st.enabled;
      var title = (this.refs.title.textContent || '片段').trim();
      var autoAlign = this.refs.autoAlign.checked;

      this._exporting = true;
      this._cancelExport = false;
      if (wasEnabled) this.engine.disable();
      this._setExportUi(autoAlign ? '准备录音并分析边界…' : '准备录音…');

      try {
        var result = await window.ABLoopExporter.exportRange({
          video: this.video,
          a: st.a,
          b: st.b,
          autoAlign: autoAlign,
          isCancelled: function () { return self._cancelExport; },
          onProgress: function (p, phase) {
            if (phase === 'record') {
              self._setExportUi('录制中 ' + Math.round(p * 100) + '% · 点击取消');
            } else if (phase === 'decode') {
              self._setExportUi('解码音频…');
            } else if (phase === 'encode') {
              self._setExportUi('编码 MP3 ' + Math.round(p * 100) + '%');
            }
          }
        });

        var name = this._fileName(title, result.refined.a, result.refined.b);
        window.ABLoopExporter.download(result.blob, name);

        var size = (result.blob.size / 1024 / 1024).toFixed(2) + ' MB';
        var bits = [];
        if (result.applied.start) {
          var dA = result.refined.a - st.a;
          bits.push('起' + (dA >= 0 ? '+' : '') + dA.toFixed(1) + 's');
        }
        if (result.applied.end) {
          var dB = result.refined.b - st.b;
          bits.push('止' + (dB >= 0 ? '+' : '') + dB.toFixed(1) + 's');
        }
        this.toast('已保存 ' + size + (bits.length ? ' · ' + bits.join(' ') : ' · 未发现明显间隙'), 'ok');
        this._recordSample(result);
      } catch (err) {
        this.toast((err && err.message) || '导出失败');
      } finally {
        this._exporting = false;
        this._cancelExport = false;
        this._setExportUi(null);
        if (wasEnabled) this.engine.enable();
      }
    }

    _loadSettings() {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      var self = this;
      try {
        chrome.storage.local.get({ settings: {} }, function (res) {
          var settings = res.settings || {};
          if (self.refs) self.refs.autoAlign.checked = settings.autoAlign !== false;
        });
      } catch (e) {}
    }

    _saveSettings(patch) {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      try {
        chrome.storage.local.get({ settings: {} }, function (res) {
          var settings = Object.assign(
            { enabled: true, autoAlign: true, collectSamples: true },
            res.settings || {},
            patch
          );
          chrome.storage.local.set({ settings: settings });
        });
      } catch (e) {}
    }

    /** 本地记录“原始点 → 修正点”，只存时间戳，不存音频 */
    _recordSample(result) {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
      try {
        chrome.storage.local.get({ settings: {} }, function (res) {
          var settings = res.settings || {};
          if (settings.collectSamples === false) return;

          chrome.storage.local.get({ alignSamples: [] }, function (data) {
            var list = data.alignSamples || [];
            list.unshift({
              rawA: result.raw.a,
              rawB: result.raw.b,
              a: result.refined.a,
              b: result.refined.b,
              appliedStart: result.applied.start,
              appliedEnd: result.applied.end,
              confStart: result.confidence.start,
              confEnd: result.confidence.end,
              reason: result.reason,
              ts: Date.now()
            });
            chrome.storage.local.set({ alignSamples: list.slice(0, 500) });
          });
        });
      } catch (e) {}
    }

    _setExportUi(text) {
      if (!this.refs) return;
      var btn = this.refs.exportBtn;

      if (text == null) {
        btn.textContent = '保存区间为 MP3';
        btn.classList.remove('busy');
        this.render();
      } else {
        btn.textContent = text;
        btn.classList.add('busy');
        this.refs.inputA.disabled = true;
        this.refs.inputB.disabled = true;
        this.refs.toggle.disabled = true;
      }
    }

    _fileName(title, a, b) {
      var safe = String(title)
        .replace(/[\\/:*?"<>|\r\n]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60) || '片段';
      return safe + '_' + a.toFixed(1) + 's-' + b.toFixed(1) + 's.mp3';
    }

    toast(text, kind) {
      if (!this.refs) return;
      var msg = this.refs.msg;
      msg.textContent = text;
      msg.classList.toggle('ok', kind === 'ok');
      msg.classList.add('show');
      window.clearTimeout(this._msgTimer);
      this._msgTimer = window.setTimeout(function () {
        msg.classList.remove('show');
      }, 1600);
    }

    /* ---------- 渲染 ---------- */
    render() {
      if (!this.refs) return;
      var st = this.engine.getState();
      var dur = this.engine.getDuration();
      var hasDur = dur > 0;
      var active = this.shadow.activeElement;

      if (active !== this.refs.inputA) {
        this.refs.inputA.value = st.a == null ? '' : fmt(st.a);
      }
      if (active !== this.refs.inputB) {
        this.refs.inputB.value = st.b == null ? '' : fmt(st.b);
      }
      this.refs.inputA.disabled = !hasDur || this._exporting;
      this.refs.inputB.disabled = !hasDur || this._exporting;
      this.refs.toggle.disabled = !(st.a != null && st.b != null) || this._exporting;
      this.refs.autoAlign.disabled = this._exporting;
      this.refs.exportBtn.disabled =
        !hasDur || ((st.a == null || st.b == null) && !this._exporting);

      this._placeHandle(this.refs.handleA, st.a, dur);
      this._placeHandle(this.refs.handleB, st.b, dur);

      if (st.a != null && st.b != null && hasDur) {
        var pa = (st.a / dur) * 100;
        var pb = (st.b / dur) * 100;
        this.refs.range.style.left = pa + '%';
        this.refs.range.style.width = Math.max(0, pb - pa) + '%';
        this.refs.range.classList.remove('hide');
      } else {
        this.refs.range.classList.add('hide');
      }

      this.refs.dur.textContent = '总时长 ' + (hasDur ? fmt(dur) : '--:--');
      this.refs.count.textContent = st.count + ' 次';
      this.refs.miniCount.textContent = st.count > 99 ? '99+' : st.count;
      this.refs.miniCount.classList.toggle('zero', !st.count);
      this.refs.toggle.textContent = st.enabled ? '循环中 · 点击停止' : '开始循环';
      this.refs.toggle.classList.toggle('on', st.enabled);
      this.root.classList.toggle('looping', st.enabled);

      this._renderTime();
    }

    _placeHandle(el, t, dur) {
      if (t == null || !dur) {
        el.classList.add('hide');
        return;
      }
      el.classList.remove('hide');
      el.style.left = Math.min(100, Math.max(0, (t / dur) * 100)) + '%';
    }

    _renderTime() {
      if (!this.refs || !this.video) return;
      var dur = this.engine.getDuration();
      var cur = this.video.currentTime || 0;
      this.refs.cur.textContent = fmt(cur);
      if (dur > 0) {
        this.refs.playhead.style.left = Math.min(100, Math.max(0, (cur / dur) * 100)) + '%';
      }
    }

    /* ---------- 逐帧刷新播放头 ---------- */
    _startUiLoop() {
      if (this._uiRaf || this.collapsed || !this.video) return;
      var self = this;
      var step = function () {
        self._uiRaf = 0;
        self._renderTime();
        if (self.video && !self.video.paused && !self.collapsed) {
          self._uiRaf = window.requestAnimationFrame(step);
        }
      };
      this._uiRaf = window.requestAnimationFrame(step);
    }

    _stopUiLoop() {
      if (this._uiRaf) {
        window.cancelAnimationFrame(this._uiRaf);
        this._uiRaf = 0;
      }
    }

    _unbindVideo() {
      if (this.video) {
        this.video.removeEventListener('timeupdate', this._onTimeUpdate);
        this.video.removeEventListener('seeked', this._onTimeUpdate);
        this.video.removeEventListener('play', this._onPlay);
        this.video.removeEventListener('pause', this._onTimeUpdate);
        this.video.removeEventListener('loadedmetadata', this._onMeta);
      }
      this._stopUiLoop();
      this.video = null;
    }
  }

  window.ABLoopOverlay = Overlay;
})();
