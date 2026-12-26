'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const sfx = require('../sfx.js');

test('sfx module exposes the documented sounds and degrades without AudioContext', () => {
  assert.deepEqual(
    sfx.supported.slice().sort(),
    [
      'card', 'click', 'cover', 'cycle', 'insert', 'jump',
      'specialLost', 'success', 'toggleOn', 'victory',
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
