'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const sfx = require('../sfx.js');

test('sfx module exposes the documented sounds and degrades without AudioContext', () => {
  assert.deepEqual(
    sfx.supported.slice().sort(),
    [
      'card', 'click', 'cover', 'cycle', 'insert', 'jump',
      'reroll', 'redBreak', 'failure', 'specialLost', 'success', 'toggleOn', 'victory',
    ].sort()
  );
  assert.equal(typeof sfx.play, 'function');
  assert.equal(typeof sfx.unlock, 'function');
  assert.equal(typeof sfx.setEnabled, 'function');
  assert.equal(sfx.isEnabled(), true);

  // Node 环境没有 AudioContext，调用应该安静降级而不是抛错。
  assert.doesNotThrow(() => sfx.unlock());
  assert.doesNotThrow(() => sfx.play('click'));
  assert.doesNotThrow(() => sfx.play('victory', { perfect: true, final: true }));
  assert.doesNotThrow(() => sfx.play('not-a-sound'));

  sfx.setEnabled(false);
  assert.equal(sfx.isEnabled(), false);
  assert.doesNotThrow(() => sfx.play('success', { combo: 3 }));
  sfx.setEnabled(true);
  assert.equal(sfx.isEnabled(), true);
});

test('合成音效可在精简 Web Audio 上播放、缓存和立即静音', () => {
  const sources = [];
  const context = {
    currentTime: 3,
    state: 'suspended',
    resume() { this.state = 'running'; },
    createBuffer(channels, length, rate) {
      const data = new Float32Array(length);
      return { getChannelData: () => data, sampleRate: rate };
    },
    createBufferSource() {
      return {
        connect() {},
        start(at) { this.at = at; sources.push(this); },
        stop() { this.stopped = true; },
      };
    },
  };
  const sandbox = { AudioContext: function () { return context; } };
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../sfx.js'), 'utf8'), sandbox);
  const api = sandbox.GameSfx;
  function play(name, options) {
    const before = sources.length;
    api.play(name, options);
    assert.equal(sources.length, before + 1, name);
    return sources.at(-1);
  }
  const samples = {};
  for (const name of api.supported) {
    const sound = play(name);
    assert.equal(context.state, 'running');
    const data = sound.buffer.getChannelData(0);
    assert.ok(data.every(value => Number.isFinite(value) && Math.abs(value) < 1), name);
    assert.ok(data.some(value => Math.abs(value) > .05), name);
    assert.equal(data[0], 0);
    assert.equal(data.at(-1), 0);
    samples[name] = data;
    sound.onended();
  }
  // Reduced-motion playback can place both sounds in the same frame.
  assert.ok(samples.card.length <= 0.08 * 24000);
  for (const impact of ['insert', 'cover', 'jump']) {
    for (const result of ['redBreak', 'success']) {
      assert.ok(samples[impact].every((v, i) => Math.abs(v + (samples[result][i] ?? 0)) < 1));
    }
  }
  const high = play('success', { combo: 8 });
  assert.notEqual(high.buffer.getChannelData(0), samples.success);
  assert.equal(play('success', { combo: 999 }).buffer, high.buffer);
  const delayed = play('cycle', { delay: .18 });
  assert.equal(delayed.at, 3.18);
  api.setEnabled(false);
  assert.ok(delayed.stopped && high.stopped);
  const count = sources.length;
  api.play('click');
  assert.equal(sources.length, count);
});

test('浏览器预热所有变体，触摸解锁后按同一音频时钟补偿延迟，静音取消排程', () => {
  let rendered = 0;
  const sources = [];
  const ctx = {
    state: 'suspended', currentTime: 4, baseLatency: .01, outputLatency: .032,
    resume() { this.state = 'running'; },
    createBuffer(_, length) {
      rendered++;
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return {
        connect() {},
        start(at) { this.at = at; sources.push(this); },
        stop() { this.stopped = true; },
      };
    },
  };
  const sandbox = {
    AudioContext: function (options) {
      assert.equal(options.latencyHint, 'interactive');
      return ctx;
    },
    setTimeout: callback => callback(),
  };
  require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../sfx.js'), 'utf8'), sandbox);
  const api = sandbox.GameSfx;
  api.setEnabled(false);
  api.warmup();
  assert.equal(rendered, 0);
  api.setEnabled(true);
  api.warmup();
  assert.equal(ctx.state, 'suspended');
  assert.equal(api.timeline(), undefined);
  assert.equal(rendered, api.supported.length + 7 + 3);
  assert.equal(sources.length, 0);
  api.play('card');
  const cue = api.timeline();
  cue(230, 'cover');
  ctx.currentTime += .02;
  cue(230, 'cycle', { delay: .18 });
  cue(300, 'success', { combo: 8 });
  assert.deepEqual(sources.map(s => Math.round(s.at * 1000)), [4000, 4188, 4368, 4258]);
  ctx.outputLatency = 1;
  api.timeline()(230, 'insert');
  assert.equal(Math.round(sources.at(-1).at * 1000), 4130);
  assert.equal(rendered, api.supported.length + 10);
  api.setEnabled(false);
  assert.ok(sources.every(s => s.stopped));
});

test('前后推动静音，保留碎裂、覆盖与冲突跳位反馈', () => {
  const cues = [];
  const emit = name => cues.push(name);
  for (const primary of ['front', 'back']) {
    sfx.land({ primary, lost: { tier: 'low' } }, emit);
    assert.deepEqual(cues, []);
    sfx.land({ primary, lost: { tier: 'high' }, cycle: true }, emit);
    assert.deepEqual(cues.splice(0), ['redBreak']);
  }
  sfx.land({ primary: 'cover', lost: { tier: 'high' }, cycle: true }, emit);
  sfx.land({ primary: 'jump', lost: { tier: 'low' } }, emit);
  assert.deepEqual(cues, ['cover', 'redBreak', 'cycle', 'jump']);
});
