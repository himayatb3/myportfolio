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

test('while he walks, the camera is behind him, not in front', () => {
  for (let p = .03; p < .86; p += .002) {
    if (p > .2 && p < .345) continue;                 // boarding, flying, stepping down
    const s = M.shotAt(p); assert.ok(s.pos[0] < -1.5, `in front of him at ${p.toFixed(3)}: ${s.pos}`);
  }
  for (let p = .88; p <= 1; p += .004) assert.ok(M.shotAt(p).pos[2] > 2, 'he faces the creek, so behind is towards the viewer');
});
test('the camera has no jolts', () => {
  const at = p => M.shotAt(p).pos; let worst = 0;
  for (let p = .002; p < .998; p += .0005) { const a = at(p - .0005), b = at(p), c = at(p + .0005); worst = Math.max(worst, Math.hypot(...b.map((v, i) => a[i] - 2 * v + c[i]))); }
  assert.ok(worst < .16, 'change of speed in one step: ' + worst);
});
test('he turns towards the aircraft on a curve, without a sideways jump', () => {
  let a = stateAt(.001, 1);
  for (let p = .0011; p < .86; p += .0001) {
    const b = stateAt(p, 1); if (b.pose !== 'walk' || a.pose !== 'walk') { a = b; continue; }
    const dx = b.x - a.x, dz = b.z - a.z, h = (a.heading + b.heading) / 2 * Math.PI / 180, side = Math.abs(dx * Math.sin(h) + dz * Math.cos(h));
    assert.ok(side < 1e-4, `slides sideways ${side} at ${p}`); a = b;
  }
});
