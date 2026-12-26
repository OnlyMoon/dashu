/*
 * 改书 Blast 音效模块（Web Audio 实时合成，无外部音频文件）。
 *
 * 音效名：
 * - click        通用按钮点击（木鱼 / 木牌轻敲）
 * - card         点选兽决
 * - insert       打书·插入（前推 / 后推，轻快上扬）
 * - cover        打书·覆盖（落位更重）
 * - jump         冲突·跳位
 * - success      顶掉蓝书（按连击数叠加音阶）
 * - cycle        循环
 * - specialLost  特殊技能被顶掉
 * - victory      通关 / 完美通关
 * - toggleOn     打开音效开关
 *
 * 浏览器要求首次发声前有用户手势：页面在 pointerdown / keydown 时调用 unlock()。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GameSfx = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const MASTER_LEVEL = 0.65;
  const LOOKAHEAD = 0.006;
  const NOISE_SECONDS = 2;
  const SUPPORTED = [
    'click', 'card', 'insert', 'cover', 'jump', 'success',
    'cycle', 'specialLost', 'victory', 'toggleOn',
  ];
  // 五声音阶的高音区，用于连击逐级上行；每升一个连击，起音与整段琶音都会抬高。
  const COMBO_SCALE = [];
  for (let octave = 0; octave < 4; octave += 1) {
    [1046.5, 1174.66, 1318.51, 1568, 1760].forEach((freq) => {
      COMBO_SCALE.push(freq * Math.pow(2, octave));
    });
  }

  let ctx = null;
  let master = null;
  let enabled = true;
  let failed = false;
  let noiseBuffer = null;

  function getContext() {
    if (!enabled || failed) return null;
    if (ctx) return ctx;
    const Ctor = root.AudioContext || root.webkitAudioContext;
    if (typeof Ctor !== 'function') {
      failed = true;
      return null;
    }
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = MASTER_LEVEL;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;
      master.connect(compressor);
      compressor.connect(ctx.destination);
      return ctx;
    } catch (err) {
      failed = true;
      ctx = null;
      master = null;
      return null;
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
  }

  function unlock() {
    if (!enabled) return;
    const context = getContext();
    if (!context) return;
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }
  }

  function play(name, options) {
    if (!enabled) return;
    const context = getContext();
    if (!context) return;
    const sound = SOUNDS[name];
    if (!sound) return;
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    const opts = options || {};
    const delay = Number(opts.delay);
    const when = context.currentTime + LOOKAHEAD + (Number.isFinite(delay) && delay > 0 ? delay : 0);
    try {
      sound(context, master, when, opts);
    } catch (err) {
      // 单个音效调度失败不影响游戏。
    }
  }

  function getNoiseBuffer(context) {
    if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) return noiseBuffer;
    const length = Math.max(1, Math.floor(context.sampleRate * NOISE_SECONDS));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  function envelopeGain(context, when, duration, peak, attack) {
    const gain = context.createGain();
    const level = Math.max(0.0001, Number(peak) || 0.08);
    const attackTime = Math.max(0.001, Math.min(Number(attack) || 0.005, duration * 0.8));
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(level, when + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    return gain;
  }

  function tone(context, destination, specs, when) {
    const start = when + (specs.delay || 0);
    const duration = Math.max(0.02, Number(specs.duration) || 0.1);
    const osc = context.createOscillator();
    osc.type = specs.type || 'sine';
    const freq = Math.max(20, Number(specs.freq) || 440);
    osc.frequency.setValueAtTime(freq, start);
    if (specs.endFreq && specs.endFreq !== freq) {
      const glide = specs.glideDuration
        ? Math.min(duration, Math.max(0.01, Number(specs.glideDuration)))
        : duration;
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, Number(specs.endFreq)), start + glide);
    }
    if (specs.detune) osc.detune.setValueAtTime(Number(specs.detune), start);
    const gain = envelopeGain(context, start, duration, specs.gain, specs.attack);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  function noise(context, destination, specs, when) {
    const start = when + (specs.delay || 0);
    const duration = Math.max(0.02, Number(specs.duration) || 0.1);
    const source = context.createBufferSource();
    source.buffer = getNoiseBuffer(context);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = specs.type || 'bandpass';
    const freq = Math.max(20, Number(specs.freq) || 1200);
    filter.frequency.setValueAtTime(freq, start);
    if (specs.endFreq && specs.endFreq !== freq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, Number(specs.endFreq)), start + duration);
    }
    filter.Q.value = Number.isFinite(Number(specs.q)) ? Number(specs.q) : 0.8;
    const gain = envelopeGain(context, start, duration, specs.gain, specs.attack);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(start, Math.random() * 1.5);
    source.stop(start + duration + 0.04);
  }

  // 带一个高八度泛音的钟 / 磬音色。
  function chime(context, destination, specs, when) {
    tone(context, destination, {
      type: specs.type || 'sine',
      freq: specs.freq,
      duration: specs.duration,
      gain: specs.gain,
      attack: specs.attack || 0.004,
      delay: specs.delay,
    }, when);
    tone(context, destination, {
      type: 'sine',
      freq: specs.freq * 2.005,
      duration: specs.duration * 0.55,
      gain: (Number(specs.gain) || 0.08) * 0.32,
      attack: 0.003,
      delay: specs.delay,
    }, when);
  }

  function soundClick(context, destination, when) {
    tone(context, destination, {
      type: 'sine', freq: 720, endFreq: 440, duration: 0.075, gain: 0.24, attack: 0.001, glideDuration: 0.05,
    }, when);
    tone(context, destination, {
      type: 'triangle', freq: 1480, endFreq: 900, duration: 0.045, gain: 0.06, attack: 0.001, glideDuration: 0.035,
    }, when);
    noise(context, destination, {
      type: 'bandpass', freq: 2400, q: 1.1, duration: 0.035, gain: 0.07, attack: 0.001,
    }, when);
  }

  function soundCard(context, destination, when) {
    noise(context, destination, {
      type: 'bandpass', freq: 950, endFreq: 2800, q: 0.9, duration: 0.2, gain: 0.15, attack: 0.012,
    }, when);
    tone(context, destination, {
      type: 'sine', freq: 880, endFreq: 1320, duration: 0.16, gain: 0.045, attack: 0.01,
    }, when);
  }

  function soundInsert(context, destination, when) {
    noise(context, destination, {
      type: 'bandpass', freq: 1400, endFreq: 4400, q: 1.2, duration: 0.3, gain: 0.16, attack: 0.01,
    }, when);
    tone(context, destination, {
      type: 'triangle', freq: 420, endFreq: 980, duration: 0.24, gain: 0.13, attack: 0.006,
    }, when);
    chime(context, destination, { freq: 1318.51, delay: 0.09, duration: 0.42, gain: 0.085 }, when);
    chime(context, destination, { freq: 1975.53, delay: 0.13, duration: 0.34, gain: 0.045 }, when);
  }

  function soundCover(context, destination, when) {
    tone(context, destination, {
      type: 'sine', freq: 190, endFreq: 62, duration: 0.28, gain: 0.46, attack: 0.002,
    }, when);
    tone(context, destination, {
      type: 'triangle', freq: 330, endFreq: 130, duration: 0.15, gain: 0.14, attack: 0.002,
    }, when);
    noise(context, destination, {
      type: 'lowpass', freq: 820, endFreq: 240, q: 0.7, duration: 0.16, gain: 0.24, attack: 0.002,
    }, when);
    noise(context, destination, {
      type: 'bandpass', freq: 2100, q: 1, duration: 0.038, gain: 0.1, attack: 0.001,
    }, when);
  }

  function soundJump(context, destination, when) {
    noise(context, destination, {
      type: 'bandpass', freq: 520, endFreq: 4200, q: 1.3, duration: 0.26, gain: 0.16, attack: 0.008,
    }, when);
    tone(context, destination, {
      type: 'sine', freq: 300, endFreq: 1180, duration: 0.22, gain: 0.12, attack: 0.004,
    }, when);
    chime(context, destination, { freq: 1760, delay: 0.12, duration: 0.34, gain: 0.055 }, when);
  }

  function soundSuccess(context, destination, when, options) {
    const combo = Math.max(1, Math.floor(Number(options && options.combo) || 1));
    const count = Math.min(4, combo + 1);
    const start = Math.min(COMBO_SCALE.length - count, Math.max(0, combo - 1));
    const notes = COMBO_SCALE.slice(start, start + count);
    notes.forEach((freq, index) => {
      chime(context, destination, {
        freq,
        delay: index * 0.065,
        duration: 0.34,
        gain: index === 0 ? 0.085 : 0.07,
      }, when);
    });
  }

  function soundCycle(context, destination, when) {
    tone(context, destination, {
      type: 'triangle', freq: 330, endFreq: 220, duration: 0.2, gain: 0.11, attack: 0.01,
    }, when);
    tone(context, destination, {
      type: 'triangle', freq: 220, endFreq: 330, duration: 0.24, gain: 0.1, attack: 0.01, delay: 0.18,
    }, when);
  }

  function soundSpecialLost(context, destination, when) {
    tone(context, destination, {
      type: 'triangle', freq: 392, endFreq: 262, duration: 0.3, gain: 0.17, attack: 0.006,
    }, when);
    tone(context, destination, {
      type: 'triangle', freq: 311, endFreq: 196, duration: 0.42, gain: 0.15, attack: 0.006, delay: 0.2,
    }, when);
    noise(context, destination, {
      type: 'lowpass', freq: 520, duration: 0.32, gain: 0.05, attack: 0.01, delay: 0.2,
    }, when);
  }

  function soundVictory(context, destination, when, options) {
    const perfect = Boolean(options && options.perfect);
    const final = Boolean(options && options.final);
    tone(context, destination, {
      type: 'sine', freq: 120, endFreq: 48, duration: 0.55, gain: 0.34, attack: 0.002,
    }, when);
    noise(context, destination, {
      type: 'lowpass', freq: 360, duration: 0.32, gain: 0.12, attack: 0.004,
    }, when);
    noise(context, destination, {
      type: 'bandpass', freq: 1600, endFreq: 5000, q: 0.8, duration: 0.9, gain: 0.05, attack: 0.12,
    }, when);

    const fanfare = [
      { freq: 587.33, delay: 0.1 },
      { freq: 880, delay: 0.24 },
      { freq: 1174.66, delay: 0.38 },
      { freq: 1318.51, delay: 0.54 },
      { freq: 1567.98, delay: 0.7 },
    ];
    fanfare.forEach((note, index) => {
      chime(context, destination, {
        freq: note.freq,
        delay: note.delay,
        duration: 0.55,
        gain: index === fanfare.length - 1 ? 0.095 : 0.075,
      }, when);
    });

    [587.33, 880, 1174.66, 1760].forEach((freq) => {
      chime(context, destination, { freq, delay: 0.92, duration: 1.05, gain: 0.055 }, when);
    });

    if (perfect || final) {
      const extra = perfect
        ? [1479.98, 1760, 2093, 2349.32]
        : [1318.51, 1567.98, 1975.53, 2349.32];
      extra.forEach((freq, index) => {
        chime(context, destination, {
          freq,
          delay: 1.06 + index * 0.09,
          duration: 0.65,
          gain: 0.045,
        }, when);
      });
    }
  }

  function soundToggleOn(context, destination, when) {
    chime(context, destination, { freq: 880, duration: 0.28, gain: 0.08 }, when);
    chime(context, destination, { freq: 1318.51, delay: 0.08, duration: 0.32, gain: 0.07 }, when);
  }

  const SOUNDS = {
    click: soundClick,
    card: soundCard,
    insert: soundInsert,
    cover: soundCover,
    jump: soundJump,
    success: soundSuccess,
    cycle: soundCycle,
    specialLost: soundSpecialLost,
    victory: soundVictory,
    toggleOn: soundToggleOn,
  };

  return {
    play,
    unlock,
    setEnabled,
    isEnabled() {
      return enabled;
    },
    supported: SUPPORTED.slice(),
  };
});
