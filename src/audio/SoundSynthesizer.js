/**
 * SoundSynthesizer - 纯 Web Audio API 声音合成器
 * 零外部音频文件，经由 masterGain + DynamicsCompressorNode 限幅输出，
 * 预生成白噪音缓冲以消除热路径分配，并严格防挂起堆积与防爆音。
 */
export class SoundSynthesizer {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this._noiseBuffer = null;

    this.muted = false;
    this.initialized = false;

    // 音效限流：按音效键记录上次播放时间，防止密集碰撞时创建过多音频节点
    this._lastPlayTime = {};
    this._throttleMs = {
      impact: 50,  // 每种材质碰撞：至少间隔 50ms (按 impact:<material> 独立限流)
      stretch: 30, // 弹弓拉伸：至少间隔 30ms
      pigPop: 80,  // 猪消除：至少间隔 80ms
      default: 60  // 其他音效默认间隔
    };
  }

  get isMuted() {
    return this.muted;
  }

  set isMuted(value) {
    this._setMuted(Boolean(value));
  }

  _safeNum(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  _setMuted(muted) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      if (typeof this.masterGain.gain.cancelScheduledValues === 'function') {
        this.masterGain.gain.cancelScheduledValues(now);
      }
      if (typeof this.masterGain.gain.setValueAtTime === 'function') {
        this.masterGain.gain.setValueAtTime(muted ? 0 : 1, now);
      } else {
        this.masterGain.gain.value = muted ? 0 : 1;
      }
    }
  }

  _createNoiseBuffer(durationSec = 1.0) {
    if (!this.ctx) return null;
    const sampleRate = this._safeNum(this.ctx.sampleRate, 44100);
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * 检查音效是否被限流（仅在音频上下文就绪且未静音时更新时间戳）
   * @param {string} soundKey - 音效标识符 (如 'stretch', 'impact:glass')
   * @param {number} [minInterval] - 可选覆盖最小间隔 (ms)
   * @returns {boolean} true 表示应该跳过播放
   */
  _isThrottled(soundKey, minInterval) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      return true;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const baseKey = soundKey.includes(':') ? soundKey.split(':')[0] : soundKey;
    const interval = Number.isFinite(minInterval)
      ? minInterval
      : (this._throttleMs[soundKey] ?? this._throttleMs[baseKey] ?? this._throttleMs.default);
    const lastTime = this._lastPlayTime[soundKey] ?? -Infinity;

    if (now - lastTime < interval) {
      return true;
    }
    this._lastPlayTime[soundKey] = now;
    return false;
  }

  init() {
    if (this.initialized) return;
    try {
      const root = typeof window !== 'undefined' ? window : globalThis;
      const AudioCtx = root && (root.AudioContext || root.webkitAudioContext);
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this._setMuted(this.muted);

      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.compressor = this.ctx.createDynamicsCompressor();
        const now = this.ctx.currentTime;
        const setParam = (param, val) => {
          if (!param) return;
          if (typeof param.setValueAtTime === 'function') {
            param.setValueAtTime(val, now);
          } else {
            param.value = val;
          }
        };
        setParam(this.compressor.threshold, -12);
        setParam(this.compressor.knee, 18);
        setParam(this.compressor.ratio, 12);
        setParam(this.compressor.attack, 0.003);
        setParam(this.compressor.release, 0.15);

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }

      // 预生成 1 秒可复用白噪音缓冲，避免每次发射/爆炸重复分配 Float32Array
      this._noiseBuffer = this._createNoiseBuffer(1.0);
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio API not supported:', e);
    }
  }

  ensureContext() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      const resumePromise = this.ctx.resume();
      if (resumePromise && typeof resumePromise.catch === 'function') {
        resumePromise.catch(() => {});
      }
    }
  }

  _canPlay(throttleKey = null, minInterval = undefined) {
    if (this.muted) return false;
    this.ensureContext();
    if (!this.ctx || this.ctx.state !== 'running' || !this.masterGain) {
      return false;
    }
    if (throttleKey && this._isThrottled(throttleKey, minInterval)) {
      return false;
    }
    return true;
  }

  toggleMute() {
    this._setMuted(!this.muted);
    return this.muted;
  }

  _playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = null,
    freqRamp = 'exponential',
    gainStart = 0.2,
    gainEnd = 0.0001,
    duration = 0.1,
    delay = 0
  }) {
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const startOffset = Math.max(0, this._safeNum(delay, 0));
    const dur = Math.max(0.005, this._safeNum(duration, 0.1));
    const startTime = now + startOffset;
    const endTime = startTime + dur;

    const f0 = Math.max(20, this._safeNum(freqStart, 440));
    const f1 = freqEnd !== null ? Math.max(20, this._safeNum(freqEnd, f0)) : null;
    const g0 = Math.max(0.0001, Math.min(1, this._safeNum(gainStart, 0.2)));
    const g1 = Math.max(0.0001, Math.min(1, this._safeNum(gainEnd, 0.0001)));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(f0, startTime);
    if (f1 !== null) {
      if (freqRamp === 'linear') {
        osc.frequency.linearRampToValueAtTime(f1, endTime);
      } else {
        osc.frequency.exponentialRampToValueAtTime(f1, endTime);
      }
    }

    gain.gain.setValueAtTime(g0, startTime);
    gain.gain.exponentialRampToValueAtTime(g1, endTime);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_) {}
    };

    osc.start(startTime);
    osc.stop(endTime);
  }

  _playNoise({
    duration = 0.2,
    delay = 0,
    filterType = 'bandpass',
    freqStart = 400,
    freqEnd = 1200,
    freqRamp = 'exponential',
    filterDuration = null,
    gainStart = 0.25,
    gainEnd = 0.0001
  }) {
    if (!this.ctx || !this.masterGain) return;
    if (!this._noiseBuffer) {
      this._noiseBuffer = this._createNoiseBuffer(1.0);
    }
    if (!this._noiseBuffer) return;

    const now = this.ctx.currentTime;
    const startOffset = Math.max(0, this._safeNum(delay, 0));
    const dur = Math.max(0.005, this._safeNum(duration, 0.2));
    const fDur = filterDuration !== null
      ? Math.max(0.005, this._safeNum(filterDuration, dur))
      : dur;
    const startTime = now + startOffset;
    const endTime = startTime + dur;
    const filterEndTime = startTime + fDur;

    const f0 = Math.max(20, this._safeNum(freqStart, 400));
    const f1 = freqEnd !== null ? Math.max(20, this._safeNum(freqEnd, f0)) : null;
    const g0 = Math.max(0.0001, Math.min(1, this._safeNum(gainStart, 0.25)));
    const g1 = Math.max(0.0001, Math.min(1, this._safeNum(gainEnd, 0.0001)));

    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;
    if (this._noiseBuffer.duration && dur > this._noiseBuffer.duration) {
      noise.loop = true;
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(f0, startTime);
    if (f1 !== null) {
      if (freqRamp === 'linear') {
        filter.frequency.linearRampToValueAtTime(f1, filterEndTime);
      } else {
        filter.frequency.exponentialRampToValueAtTime(f1, filterEndTime);
      }
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(g0, startTime);
    gain.gain.exponentialRampToValueAtTime(g1, endTime);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch (_) {}
    };

    noise.start(startTime);
    noise.stop(endTime);
  }

  // 1. 弹弓皮筋拉伸音效
  playSlingshotStretch(tension = 0.5) {
    if (!this._canPlay('stretch')) return;
    const t = Math.max(0, Math.min(1, this._safeNum(tension, 0.5)));
    this._playTone({
      type: 'triangle',
      freqStart: 120 + t * 180,
      gainStart: 0.08,
      gainEnd: 0.0001,
      duration: 0.08
    });
  }

  // 兼容别名
  playStretch(tension = 0.5) {
    this.playSlingshotStretch(tension);
  }

  // 2. 发射嗖嗖声 (Swoosh)
  playSwoosh() {
    if (!this._canPlay()) return;
    this._playNoise({
      duration: 0.2,
      filterType: 'bandpass',
      freqStart: 400,
      freqEnd: 1200,
      freqRamp: 'exponential',
      filterDuration: 0.15,
      gainStart: 0.25,
      gainEnd: 0.0001
    });
  }

  // 兼容别名
  playLaunch() {
    this.playSwoosh();
  }

  // 3. 黄鸟冲刺音效 (Speed Boost)
  playBoost() {
    if (!this._canPlay()) return;
    this._playTone({
      type: 'sawtooth',
      freqStart: 300,
      freqEnd: 1200,
      gainStart: 0.2,
      gainEnd: 0.0001,
      duration: 0.25
    });
  }

  // 兼容别名：按小鸟类型播放技能音效
  playAbility(type = 'yellow') {
    if (type === 'black' || type === 'bomb') {
      this.playExplosion();
    } else if (type === 'blue') {
      this.playSplit();
    } else {
      this.playBoost();
    }
  }

  // 4. 黑鸟爆炸音效 (Explosion Boom)
  playExplosion() {
    if (!this._canPlay()) return;

    // 低音 Sub-bass 振荡器
    this._playTone({
      type: 'sine',
      freqStart: 150,
      freqEnd: 30,
      gainStart: 0.6,
      gainEnd: 0.0001,
      duration: 0.5
    });

    // 复用预生成白噪音
    this._playNoise({
      duration: 0.4,
      filterType: 'lowpass',
      freqStart: 800,
      freqEnd: 100,
      freqRamp: 'linear',
      gainStart: 0.5,
      gainEnd: 0.0001
    });
  }

  // 5. 蓝鸟分裂音效 (Triple Chirp)
  playSplit() {
    if (!this._canPlay()) return;
    const freqs = [600, 800, 1000];
    for (let i = 0; i < freqs.length; i++) {
      const freq = freqs[i];
      this._playTone({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.5,
        gainStart: 0.15,
        gainEnd: 0.0001,
        duration: 0.1,
        delay: i * 0.04
      });
    }
  }

  // 6. 材质撞击音效 (Glass / Wood / Stone)
  playImpact(material = 'wood', force = 1) {
    const mat = typeof material === 'string' && material ? material : 'wood';
    if (!this._canPlay(`impact:${mat}`)) return;

    const safeForce = Math.max(0, this._safeNum(force, 1));
    const volume = Math.min(Math.max(safeForce / 10, 0.05), 0.4);

    if (mat === 'glass') {
      this._playTone({
        type: 'sine',
        freqStart: 1800 + Math.random() * 400,
        gainStart: volume,
        gainEnd: 0.0001,
        duration: 0.1
      });
    } else if (mat === 'stone') {
      this._playTone({
        type: 'square',
        freqStart: 90 + Math.random() * 40,
        gainStart: volume * 0.8,
        gainEnd: 0.0001,
        duration: 0.18
      });
    } else {
      this._playTone({
        type: 'triangle',
        freqStart: 250 + Math.random() * 100,
        gainStart: volume,
        gainEnd: 0.0001,
        duration: 0.12
      });
    }
  }

  // 7. 猪消除啵啵音效 (Pig Pop)
  playPigPop() {
    if (!this._canPlay('pigPop')) return;
    this._playTone({
      type: 'sine',
      freqStart: 500,
      freqEnd: 150,
      gainStart: 0.3,
      gainEnd: 0.0001,
      duration: 0.15
    });
  }

  // 8. 按钮点击音效
  playClick() {
    if (!this._canPlay()) return;
    this._playTone({
      type: 'sine',
      freqStart: 600,
      gainStart: 0.05,
      gainEnd: 0.0001,
      duration: 0.05
    });
  }

  // 9. 通关欢呼音符序列
  playVictory() {
    if (!this._canPlay()) return;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    for (let i = 0; i < notes.length; i++) {
      this._playTone({
        type: 'triangle',
        freqStart: notes[i],
        gainStart: 0.2,
        gainEnd: 0.0001,
        duration: 0.25,
        delay: i * 0.12
      });
    }
  }

  // 10. 失败下行音效 (Descending Sad Trombone / Chime)
  playDefeat() {
    if (!this._canPlay()) return;
    const notes = [
      { freqStart: 293.66, freqEnd: null, delay: 0.0, duration: 0.16 },
      { freqStart: 277.18, freqEnd: null, delay: 0.17, duration: 0.16 },
      { freqStart: 261.63, freqEnd: null, delay: 0.34, duration: 0.16 },
      { freqStart: 246.94, freqEnd: 215.0, delay: 0.51, duration: 0.36 }
    ];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      this._playTone({
        type: 'triangle',
        freqStart: n.freqStart,
        freqEnd: n.freqEnd,
        freqRamp: 'exponential',
        gainStart: 0.18,
        gainEnd: 0.0001,
        duration: n.duration,
        delay: n.delay
      });
    }
  }

  // 11. 销毁音频上下文并释放节点引用
  destroy() {
    try {
      if (this.masterGain) this.masterGain.disconnect();
    } catch (_) {}
    try {
      if (this.compressor) this.compressor.disconnect();
    } catch (_) {}

    if (this.ctx && typeof this.ctx.close === 'function' && this.ctx.state !== 'closed') {
      try {
        const closePromise = this.ctx.close();
        if (closePromise && typeof closePromise.catch === 'function') {
          closePromise.catch(() => {});
        }
      } catch (_) {}
    }

    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this._noiseBuffer = null;
    this.initialized = false;
    this._lastPlayTime = {};
  }
}
