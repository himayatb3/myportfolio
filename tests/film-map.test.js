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
const M = require('../film-map.js');
test('he turns towards the aircraft door and climbs to it', () => {
  const s = stateAt(M.BOARD - 1e-6, 1);
  assert.ok(Math.abs(s.heading - 90) < 1 && Math.abs(s.y - M.FLOOR) < .01 && Math.abs(s.x - M.DOOR_X) < .01);
});
test('the aeroplane is parked when he boards and when he steps out', () => {
  for (const p of [M.BOARD, M.LAND]) { const a = M.planeAt(p); assert.ok(a.y < .01 && Math.abs(a.pitch) < .5, JSON.stringify(a)); }
  assert.ok(M.planeAt(M.SWAP).y > 40);
});
test('the camera keeps moving, never jumps, and never touches him', () => {
  let last = M.shotAt(0), turning = 0;
  for (let p = .001; p <= 1; p += .001) {
    const s = M.shotAt(p), step = Math.hypot(...s.pos.map((v, i) => v - last.pos[i]));
    assert.ok(step < 2.6, `jump of ${step} at ${p}`);
    if (step > .005) turning++;
    if (s.follow < .01) assert.ok(Math.hypot(s.pos[0], s.pos[2]) > 2.5, 'too close at ' + p);
    last = s;
  }
  assert.ok(turning > 850);
});
