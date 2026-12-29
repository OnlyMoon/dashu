/* 原创游戏音效。合成单声道短采样，每种音色只渲染一次。
 * 不依赖 Oscillator、Biquad 或压缩器，兼容精简的小游戏 Web Audio 实现。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GameSfx = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const RATE = 24000;
  const TAU = Math.PI * 2;
  const cache = new Map();
  const active = new Set();
  let context;
  let enabled = true;

  // Durations in seconds. Include the decay tail in the cached buffer.
  const lengths = {
    click: 0.13,
    card: 0.072,
    reroll: 0.33,
    toggleOn: 0.38,
    insert: 0.34,
    cover: 0.37,
    jump: 0.39,
    cycle: 0.41,
    redBreak: 0.31,
    success: 0.58,
    specialLost: 0.67,
    failure: 0.83,
    victory: 1.65,
  };

  function render(name, variant) {
    const buffer = context.createBuffer(1, Math.ceil(lengths[name] * RATE), RATE);
    const samples = buffer.getChannelData(0);
    // Private PRNG keeps sound design independent of the engine's random stream.
    let seed = 3791;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    }

    // Damped resonances, with a short pitch fall for skin and wood impacts.
    function ring(at, hz, duration, level, bend = 0, attack = 0.002) {
      const offset = Math.round(at * RATE);
      const count = Math.min(Math.ceil(duration * RATE), samples.length - offset);
      const step = (TAU * hz) / RATE;
      const decay = Math.exp(-6 / count);
      const settle = Math.exp(-1 / (0.019 * RATE));
      let phase = 0;
      for (let i = 0; i < count; i++) {
        samples[offset + i] +=
          Math.sin(phase) * level * Math.min(1, i / (attack * RATE), (count - i - 1) / 64);
        phase += step * (1 + bend);
        level *= decay;
        bend *= settle;
      }
    }

    // Subtract two low-passes for a moving band of air or paper friction.
    function silk(at, duration, start, end, level, peak = 0.22) {
      const offset = Math.round(at * RATE);
      const count = Math.min(Math.ceil(duration * RATE), samples.length - offset);
      let low = 0,
        high = 0;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const k = ((start + (end - start) * t) * TAU) / RATE;
        const sample = random();
        high += ((sample - high) * k) / (1 + k);
        low += ((sample - low) * k) / (4 + k);
        const env = t < peak ? t / peak : (1 - t) / (1 - peak);
        samples[offset + i] += (high - low) * level * env * env;
      }
    }

    function jade(at, hz, level, duration) {
      ring(at, hz, duration, level);
      ring(at, hz * 1.013, duration * 0.82, level * 0.31);
      ring(at, hz * 2.68, duration * 0.35, level * 0.24);
      ring(at, hz * 4.17, duration * 0.16, level * 0.13);
    }

    function strike(hz, level) {
      ring(0, hz, 0.29, level, 1.35);
      ring(0.002, hz * 2.38, 0.15, level * 0.57, 0.36);
      silk(0, 0.083, 4400, 600, level * 1.4, 0.04);
    }

    function fragments(hz, level) {
      silk(0, 0.115, 5400, 1750, level * 2, 0.04);
      for (let i = 0; i < 7; i++) {
        const at = 0.006 + i * i * 0.0045;
        ring(at, hz * (1 + random() * 0.44), 0.092, level / (1 + i * 0.45), 0.08);
        silk(at, 0.04, 3300, 950, level, 0.08);
      }
    }

    switch (name) {
      case 'click': // 轻碰玉扣
        jade(0, 815, 0.124, 0.12);
        ring(0, 326, 0.069, 0.147, 0.3);
        break;
      case 'toggleOn':
        jade(0, 663, 0.135, 0.36);
        silk(0.005, 0.18, 1100, 3900, 0.09);
        break;
      case 'card': // 玉扣轻击：短起音，不叠加翻页拖尾
        ring(0, 1090, 0.072, 0.27, 0.025, 0.0005);
        ring(0, 2750, 0.032, 0.15, 0, 0.0003);
        ring(0, 580, 0.034, 0.18, 0.17, 0.0005);
        break;
      case 'reroll':
        for (let i = 0; i < 3; i++) {
          silk(i * 0.067, 0.147, 1100 + i * 310, 4200, 0.34, 0.23);
          ring(i * 0.067, 342 - i * 36, 0.084, 0.12, 0.47);
        }
        break;
      case 'insert':
        strike(152, 0.29);
        silk(0.015, 0.31, 430, 3100, 0.49, 0.36);
        ring(0.096, 418, 0.16, 0.119, 0.24);
        break;
      case 'cover': // 落印，低频留出手机扬声器能还原的泛音
        strike(106, 0.42);
        ring(0.012, 346, 0.2, 0.19, 0.13);
        ring(0.021, 693, 0.33, 0.093);
        break;
      case 'jump':
        silk(0, 0.13, 800, 5200, 0.41, 0.43);
        silk(0.102, 0.23, 3800, 550, 0.33, 0.15);
        ring(0.109, 210, 0.26, 0.27, 1.2);
        break;
      case 'cycle':
        silk(0, 0.36, 2900, 480, 0.28, 0.34);
        silk(0.106, 0.29, 370, 3400, 0.28, 0.58);
        jade(0.139, 922, 0.083, 0.25);
        break;
      case 'redBreak':
        fragments(1090, 0.15);
        ring(0.015, 229, 0.17, 0.166, 0.28);
        break;
      case 'success': {
        // Cap the pitch and add resonant weight at high combos.
        const hz = 710 * 2 ** (variant / 9);
        fragments(2350, 0.105);
        jade(0.014, hz, 0.159, 0.48);
        if (variant >= 2) ring(0.026, hz / 2, 0.39, 0.105, 0.035);
        if (variant >= 4) silk(0.026, 0.47, 1300, 5400, 0.18, 0.21);
        break;
      }
      case 'specialLost':
        ring(0, 524, 0.63, 0.217, 0.34);
        ring(0.01, 512, 0.49, 0.105, 0.27);
        silk(0, 0.56, 3000, 320, 0.27, 0.14);
        break;
      case 'failure':
        ring(0, 168, 0.76, 0.223, 0.32, 0.013);
        ring(0.016, 342, 0.59, 0.108, 0.12, 0.016);
        silk(0.006, 0.78, 1480, 220, 0.25, 0.19);
        break;
      case 'victory': {
        // One resonating gong with a silk swell and scattered bright particles.
        const perfect = variant & 1,
          final = variant & 2;
        strike(124, 0.33);
        ring(0.055, 311, 1.56, 0.21, 0.029, 0.064);
        ring(0.063, 468, 1.4, 0.122, 0.016, 0.073);
        silk(0.001, 1.21, 550, 3800, 0.31, 0.32);
        jade(0.31, 933, 0.143, 1.27);
        if (perfect) jade(0.35, 1399, 0.083, 1.15);
        if (final) ring(0.25, 155, 1.34, 0.188, 0.09, 0.06);
        for (let i = 0; i < (perfect || final ? 17 : 9); i++)
          ring(0.43 + random() * 0.27 + i * 0.038, 2300 + random() * 1300, 0.24, 0.041);
        break;
      }
    }
    return buffer;
  }

  function prepare() {
    if (context && context.state !== 'closed') return context;
    const Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) return;
    try {
      context = new Ctor({ latencyHint: 'interactive' });
    } catch (_) {
      context = new Ctor();
    }
    cache.clear();
    active.clear();
    return context;
  }

  function sample(name, variant) {
    const key = name + variant;
    if (!cache.has(key)) cache.set(key, render(name, variant));
    return cache.get(key);
  }

  // Prepare during image loading. Only a user gesture should resume the context.
  let warming = false;
  function warmup() {
    if (!enabled || warming) return;
    try {
      if (!prepare()) return;
    } catch (_) {
      return; // Some browsers require even construction to occur on a gesture.
    }
    const queue = [];
    for (const name of Object.keys(lengths)) {
      const variants = name === 'success' ? 8 : name === 'victory' ? 4 : 1;
      for (let i = 0; i < variants; i++) {
        if (!cache.has(name + i)) queue.push([name, i]);
      }
    }
    if (!queue.length) return;
    warming = true;
    function step() {
      warming = false;
      if (!enabled || context.state === 'closed') return;
      try {
        sample(...queue.shift());
        if (queue.length) {
          root.setTimeout(step, 0);
          warming = true;
        }
      } catch (_) {
        // Keep on-demand rendering available if preloading is unsupported.
      }
    }
    step();
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!prepare()) return;
      if (context.state === 'suspended' || context.state === 'interrupted') {
        const pending = context.resume();
        if (pending && pending.catch) pending.catch(() => {});
      }
    } catch (_) {
      /* A later user gesture may unlock sound. */
    }
  }

  function stop(source) {
    active.delete(source);
    try {
      source.stop();
    } catch (_) {
      /* Already finished. */
    }
  }

  function play(name, options = {}) {
    if (!enabled || !Object.prototype.hasOwnProperty.call(lengths, name)) return;
    unlock();
    if (!context) return;
    try {
      const variant =
        name === 'success'
          ? Math.max(0, Math.min(7, Math.floor(options.combo || 1) - 1))
          : name === 'victory'
            ? (options.perfect ? 1 : 0) + (options.final ? 2 : 0)
            : 0;
      const buffer = sample(name, variant);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.onended = () => active.delete(source);
      source.connect(context.destination);
      const delay = Number(options.delay);
      const now = context.currentTime;
      const when = Number.isFinite(options.at) ? Math.max(now, options.at) : now;
      source.start(when + (Number.isFinite(delay) && delay > 0 ? delay : 0));
      if (active.size >= 12) stop(active.values().next().value);
      active.add(source);
    } catch (_) {
      /* Missing audio capabilities must never block play. */
    }
  }

  // Anchor all cues to one audio clock reading. Device estimates can be absent
  // or stale after a route change. Never move the impact ahead of the cast.
  function timeline() {
    if (!enabled || !context || context.state !== 'running') return;
    const valid = n => Number.isFinite(n) && n > 0 ? n : 0;
    const lead = Math.min(0.12, valid(context.baseLatency) + valid(context.outputLatency));
    const start = context.currentTime;
    return (ms, name, options) => play(name, { ...options, at: start + Math.max(0, ms / 1000 - lead) });
  }

  // 前推、后推只保留碎裂反馈，避免移动时叠加气流声。
  function land(result, emit = play) {
    const { primary, lost, cycle } = result;
    const push = primary === 'front' || primary === 'back';
    if (primary === 'cover' || primary === 'jump') emit(primary);
    if (lost?.tier === 'high') emit('redBreak');
    if (cycle && !push) emit('cycle', { delay: 0.18 });
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) active.forEach(stop);
  }

  return { play, land, unlock, warmup, timeline, setEnabled, isEnabled: () => enabled, supported: Object.keys(lengths) };
});
