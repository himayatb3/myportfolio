const test = require('node:test'), assert = require('node:assert');
const { stateAt } = require('../film-map.js');
test('order of sets and poses', () => {
  assert.equal(stateAt(0, 1).set, 'kashmir');
  assert.equal(stateAt(0.25, 1).set, 'flight');
  assert.equal(stateAt(0.25, 1).pose, 'fly');
  assert.equal(stateAt(0.5, 1).set, 'dubai');
  assert.equal(stateAt(0.95, 1).pose, 'sit');
});
test('walks in from off-stage', () => assert.ok(stateAt(0, 1).x < 0));
test('turns around when rewinding, but stays seated forward', () => {
  assert.equal(stateAt(0.5, -1).facing, -1);
  assert.equal(stateAt(0.95, -1).facing, 1);
});
test('clamps', () => assert.deepEqual(stateAt(2, 1), stateAt(1, 1)));
test('distance walked never goes backwards inside a set', () => {
  for (const [a, b] of [[0, 0.219], [0.32, 1]]) {
    let last = -1e9;
    for (let p = a; p <= b; p += 0.001) { const w = stateAt(p, 1).walked; assert.ok(w >= last); last = w; }
  }
});
