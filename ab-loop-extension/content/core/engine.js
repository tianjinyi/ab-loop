/**
 * A-B 循环引擎
 * 用 requestAnimationFrame 逐帧检测播放头，越过 B 点即 seek 回 A 点。
 * 关键点：seek 是异步的，必须加锁 + 兜底释放，否则会连续触发 seek 导致播放器卡死。
 */
(function () {
  'use strict';

  var MIN_GAP = 0.05;

  function clamp(v, min, max) {
    if (!isFinite(v)) return min;
    return Math.min(Math.max(v, min), max);
  }

  function round(t) {
    return Math.round(t * 1000) / 1000;
  }

  class LoopEngine {
    constructor() {
      this.video = null;
      this.a = null;
      this.b = null;
      this.enabled = false;
      this.count = 0;

      this._seeking = false;
      this._loopSeek = false;
      this._raf = 0;
      this._seekTimer = 0;
      this._handlers = Object.create(null);
      this._videoListeners = [];
      this._tick = this._tick.bind(this);
      this._onVisibilityChange = this._onVisibilityChange.bind(this);
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }

    /* ---------- 事件 ---------- */
    on(type, fn) {
      if (!this._handlers[type]) this._handlers[type] = [];
      this._handlers[type].push(fn);
      return () => this.off(type, fn);
    }

    off(type, fn) {
      var list = this._handlers[type];
      if (!list) return;
      var i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    }

    emit(type, data) {
      var list = this._handlers[type];
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        try {
          list[i](data);
        } catch (err) {
          console.error('[回溯] 事件处理出错', err);
        }
      }
    }

    /* ---------- 状态 ---------- */
    getDuration() {
      var d = this.video ? this.video.duration : NaN;
      return isFinite(d) && d > 0 ? d : 0;
    }

    getCurrentTime() {
      return this.video ? this.video.currentTime : 0;
    }

    getState() {
      return {
        a: this.a,
        b: this.b,
        enabled: this.enabled,
        count: this.count
      };
    }

    /* ---------- 绑定视频元素 ---------- */
    bind(video) {
      if (!video || video === this.video) return;
      this.unbind();
      this.video = video;

      var self = this;
      var onPlay = function () {
        if (self.enabled) self._schedule();
        self.emit('change');
      };
      var onPause = function () {
        self._cancel();
        self.emit('change');
      };
      var onEnded = function () {
        if (!self.enabled || self.a == null) return;
        self.seekTo(self.a);
        var p = self.video && self.video.play();
        if (p && p.catch) p.catch(function () {});
      };

      // 后台标签页里 rAF 会被完全暂停，用播放器自己的 timeupdate 事件兜底
      var onTimeUpdate = function () {
        if (!document.hidden) return;
        self._checkBackground();
      };

      this._videoListeners = [
        ['play', onPlay],
        ['pause', onPause],
        ['ended', onEnded],
        ['timeupdate', onTimeUpdate]
      ];
      this._videoListeners.forEach(function (pair) {
        video.addEventListener(pair[0], pair[1]);
      });

      this.emit('change');
    }

    unbind() {
      var video = this.video;
      if (video) {
        this._videoListeners.forEach(function (pair) {
          video.removeEventListener(pair[0], pair[1]);
        });
      }
      this._videoListeners = [];
      this._cancel();
      this._seeking = false;
      this.video = null;
    }

    /* ---------- A / B 设置 ---------- */
    setA(sec) {
      var d = this.getDuration();
      var t = d > 0 ? clamp(sec, 0, d) : Math.max(0, Number(sec) || 0);
      this.a = round(t);

      // A 越过 B 时按需求清空 B，避免出现非法区间
      if (this.b != null && this.a >= this.b - MIN_GAP) {
        this.b = null;
        this.enabled = false;
        this._cancel();
      }

      this.emit('change');
      return this.a;
    }

    setB(sec) {
      if (this.a == null) return { ok: false, reason: 'noA' };

      var d = this.getDuration();
      var max = d > 0 ? d : Math.max(Number(sec) || 0, this.a + MIN_GAP);
      var t = clamp(sec, 0, max);

      if (t <= this.a + MIN_GAP) return { ok: false, reason: 'tooSmall' };

      this.b = round(t);
      if (!this.enabled) this.enable();
      else this.emit('change');

      return { ok: true, b: this.b };
    }

    clear() {
      this.a = null;
      this.b = null;
      this.enabled = false;
      this.count = 0;
      this._cancel();
      this.emit('change');
    }

    /* ---------- 开关 ---------- */
    enable() {
      if (this.a == null || this.b == null || this.b <= this.a) return false;

      this.enabled = true;
      this.count = 0;

      var v = this.video;
      if (v) {
        if (v.currentTime < this.a || v.currentTime > this.b) this.seekTo(this.a);
        else if (!v.paused) this._schedule();
      }

      this.emit('change');
      return true;
    }

    disable() {
      this.enabled = false;
      this.count = 0;
      this._cancel();
      this.emit('change');
    }

    toggle() {
      if (this.enabled) this.disable();
      else this.enable();
    }

    /** 恢复持久化状态：不主动 seek，避免打开页面就跳走 */
    applyState(state) {
      var s = state || {};
      this._cancel();

      var d = this.getDuration();
      var a = typeof s.a === 'number' && isFinite(s.a) ? Math.max(0, s.a) : null;
      var b = typeof s.b === 'number' && isFinite(s.b) ? s.b : null;

      if (a != null && d > 0) a = Math.min(a, d);
      if (b != null && d > 0) b = Math.min(b, d);
      if (b != null && (a == null || b <= a + MIN_GAP)) b = null;

      this.a = a == null ? null : round(a);
      this.b = b == null ? null : round(b);
      this.count = 0;
      this.enabled = !!(s.enabled && this.a != null && this.b != null);

      if (this.enabled && this.video && !this.video.paused) this._schedule();
      this.emit('change');
    }

    /* ---------- seek ---------- */
    seekTo(t) {
      var v = this.video;
      if (!v || !isFinite(t)) {
        this._loopSeek = false;
        return;
      }

      var self = this;
      var loopSeek = this._loopSeek;
      this._loopSeek = false;
      this._seeking = true;
      this._cancel();
      window.clearTimeout(this._seekTimer);

      var release = function () {
        if (!self._seeking) return;
        self._seeking = false;
        v.removeEventListener('seeked', release);
        window.clearTimeout(self._seekTimer);

        // 循环回跳被播放器拒绝（仍停在 B 之后）时关闭循环，避免反复 seek 卡死
        if (loopSeek && self.enabled && self.b != null && !v.paused && v.currentTime >= self.b - 0.01) {
          self.enabled = false;
          self.emit('failed', { reason: 'seek' });
          self.emit('change');
          return;
        }

        if (self.enabled && v && !v.paused) self._schedule();
        self.emit('time', { currentTime: v.currentTime });
      };

      v.addEventListener('seeked', release);
      try {
        v.currentTime = Math.max(0, t);
      } catch (err) {
        this._seeking = false;
        v.removeEventListener('seeked', release);
        return;
      }

      // 分片流下 seeked 可能迟迟不触发，兜底释放锁
      this._seekTimer = window.setTimeout(release, 800);
      this.emit('time', { currentTime: t });
    }

    /* ---------- 逐帧检测 ---------- */
    _onVisibilityChange() {
      if (document.hidden) {
        this._cancel();
      } else if (this.enabled && this.video && !this.video.paused) {
        this._schedule();
      }
    }

    /** 后台标签页的粗粒度检测（timeupdate 驱动） */
    _checkBackground() {
      var v = this.video;
      if (!v || !this.enabled || this._seeking || this.a == null || this.b == null || v.paused) return;
      if (v.currentTime >= this.b) {
        this.count += 1;
        this._loopSeek = true;
        this.seekTo(this.a);
        this.emit('loop', { count: this.count });
        this.emit('change');
      }
    }

    _tick() {
      this._raf = 0;
      var v = this.video;

      if (!v || !this.enabled || this._seeking || this.a == null || this.b == null) return;
      if (v.paused) return;

      var rate = v.playbackRate > 0 ? v.playbackRate : 1;
      var lookahead = rate / 60; // 按当前倍速提前一帧判定

      if (v.currentTime + lookahead >= this.b) {
        this.count += 1;
        this._loopSeek = true;
        this.seekTo(this.a);
        this.emit('loop', { count: this.count });
        this.emit('change');
        return;
      }

      this._schedule();
    }

    _schedule() {
      if (this._raf) return;
      this._raf = window.requestAnimationFrame(this._tick);
    }

    _cancel() {
      if (this._raf) {
        window.cancelAnimationFrame(this._raf);
        this._raf = 0;
      }
    }
  }

  window.ABLoopEngine = LoopEngine;
})();
