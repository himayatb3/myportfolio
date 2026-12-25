/*
  Film map: where he is, where the aeroplane is and where the camera is, for any point in the scroll.
  p runs from 0 (top of the page) to 1 (bottom). Distances are metres: x along the path, y up, z towards the viewer.
  No DOM and no 3D library in here, so it can be tested with Node.
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilmMap = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOARD = 0.22;    // he steps into the aeroplane in Srinagar
  const SWAP = 0.267;    // above the clouds, Kashmir is swapped for Dubai
  const LAND = 0.32;     // he steps out in Dubai
  const SIT = 0.86;      // he reaches the bench
  const START_X = -7, DOOR_X = 24, BENCH_X = 78;
  const TO_DOOR = 6;     // from the path to just inside the aircraft door
  const FLOOR = 1.72;    // height of the cabin floor
  const PLANE_Z = -6.5;
  const BEND = 1.1;      // he turns towards and away from the aircraft on a curve of this radius
  const ARC = BEND * Math.PI / 2;
  const KASHMIR = DOOR_X - START_X - BEND + ARC + TO_DOOR - BEND, DUBAI = TO_DOOR - BEND + ARC + BENCH_X - BEND;

  // Steps of the boarding stairs: tread depth, height, and where the first one starts
  const TREADS = 8, TREAD = .42, FIRST = -1.54, RISE = FLOOR / TREADS;
  const groundAt = (x, z, door) => Math.abs(x - door) > .75 || z > FIRST ? 0 : RISE * Math.min(TREADS, Math.floor((FIRST - z) / TREAD) + 1);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Pace. He slows at each of these points, where there is something to read, and moves faster in between.
  const PAUSES = [0, .088, .163, BOARD], WORK = [LAND, .385, .475, .545, .632, .722, .812, SIT], EASE = .6;
  function paced(p) {
    for (const row of [PAUSES, WORK]) for (let i = 0; i < row.length - 1; i++) if (p >= row[i] && p <= row[i + 1]) { const l = row[i + 1] - row[i], t = (p - row[i]) / l; return row[i] + l * (t - EASE / (2 * Math.PI) * Math.sin(2 * Math.PI * t)); }
    return p;
  }
  // How far he turns his head towards the work beside him, 0 to 1
  const gazeAt = p => { let g = 0; for (const a of [.163, .385, .475, .545, .632, .812]) g = Math.max(g, Math.exp(-Math.pow((p - a) / .017, 2))); return g; };

  function stateAt(p, direction) {
    p = clamp(p, 0, 1);
    const set = p < BOARD ? 'kashmir' : p < LAND ? 'flight' : 'dubai';
    const pose = set === 'flight' ? 'fly' : p >= SIT ? 'sit' : 'walk';
    const facing = pose === 'walk' && direction < 0 ? -1 : 1;
    let walked, x, z, heading;                          // heading: 0 looks along the path, 90 looks away from the viewer
    if (p < LAND) {
      walked = KASHMIR * clamp(paced(p) / BOARD, 0, 1);
      const a = clamp((walked - (DOOR_X - START_X - BEND)) / BEND, 0, Math.PI / 2);
      x = Math.min(START_X + walked, DOOR_X - BEND) + BEND * Math.sin(a);
      z = -BEND * (1 - Math.cos(a)) - Math.max(0, walked - (DOOR_X - START_X - BEND + ARC));
      heading = a * 180 / Math.PI;
    } else {
      walked = DUBAI * clamp((paced(p) - LAND) / (SIT - LAND), 0, 1);
      const s = walked - (TO_DOOR - BEND), a = clamp(s / BEND, 0, Math.PI / 2);
      z = Math.min(0, s) - BEND * (1 - Math.sin(a));
      x = BEND * (1 - Math.cos(a)) + Math.max(0, s - ARC);
      heading = a * 180 / Math.PI - 90 + 90 * smooth((p - SIT) / .016);
    }
    const y = FLOOR * clamp((-z - 1.33) / 3.36, 0, 1);   // his body follows the slope; his feet find the steps
    return { set, pose, facing, x, y, z, walked, heading };
  }

  // Steps taken, counted in cycles, for a distance walked. On the stairs each step climbs one tread, so strides are short.
  const STRIDE = 1.36, SHORT = TREAD * 2;
  const strideAt = (walked, set) => { const s = set === 'kashmir' ? KASHMIR - walked : walked; return lerp(SHORT, STRIDE, smooth((s - 3.6) / 1.3)); };
  const table = set => { const t = [0], n = Math.ceil((set === 'kashmir' ? KASHMIR : DUBAI) * 50); for (let i = 0; i < n; i++) t.push(t[i] + .02 / strideAt((i + .5) * .02, set)); return t; };
  const counted = { kashmir: table('kashmir'), dubai: table('dubai') };
  function gaitAt(walked, set) {
    const t = counted[set], i = clamp(walked * 50, 0, t.length - 1.0001), k = Math.floor(i);
    return { phase: lerp(t[k], t[k + 1], i - k), stride: strideAt(walked, set) };
  }

  // The aeroplane, measured at the foot of its door. pitch is in degrees, nose up positive.
  function planeAt(p) {
    const up = t => 46 * smooth((t - .22) / .78);
    const out = p < SWAP;
    const t = out ? clamp((p - .2215) / (SWAP - .2215), 0, 1) : clamp((p - SWAP) / (.317 - SWAP), 0, 1);
    const run = 170;
    if (out) return { set: 'kashmir', x: DOOR_X + run * Math.pow(t, 1.9), y: up(t), pitch: 11 * Math.sin(Math.PI * clamp((t - .16) / .84, 0, 1)), power: clamp((p - .19) / .02, 0, 1), air: clamp((t - .22) / .1, 0, 1), t };
    return { set: 'dubai', x: -run * Math.pow(1 - t, 1.9), y: up(1 - t), pitch: -5 * Math.sin(Math.PI * clamp(t / .62, 0, 1)) + 4 * Math.sin(Math.PI * clamp((t - .55) / .3, 0, 1)), power: 1 - clamp((p - .322) / .02, 0, 1), air: clamp((.78 - t) / .1, 0, 1), t };
  }

  /*
    Camera moves. Each row: scroll position, what it follows (0 him, 1 the aeroplane),
    camera offset x y z, point it looks at x y z, lens angle.
    Between rows the camera glides along a smooth curve.
  */
  const SHOTS = [
    [0.000, 0, -10, 4.6, 25, 7, 7.4, -22, 44],        // the lake and the mountains, him small on the shore
    [0.036, 0, -6.4, 3.2, 9, 2.6, 1.6, -3, 38],       // swoops down behind him
    [0.052, 0, -5.4, 2.1, 3.6, 2.6, 1.6, -1, 38],
    [0.070, 0, -5.3, 2, .8, 3, 1.36, -.4, 40],     // straight behind him, through the university gate
    [0.100, 0, -5, 1.8, .8, 3, 1.24, -.5, 40],
    [0.122, 0, -4.4, 1.4, 3, 3, 1.27, -1, 38],      // close and low: his back, the mountains ahead
    [0.145, 0, -4.4, 1.6, 4.8, 2.6, 1.4, -1.8, 38],
    [0.180, 0, -4.8, 1.5, 5.6, 2.2, 1.35, -2, 40],     // along the signposts
    [0.206, 0, -5.2, 2.6, 7, 2, 2.2, -4, 42],         // the aeroplane comes into view
    [0.219, 1, -1.6, 2.7, 8.6, .6, 2.6, 0, 42],       // behind him as he climbs the steps
    [0.233, 1, 13, 3, 17, -1, 2.9, 0, 42],
    [0.245, 1, 24, 5, 13, -1, 3, 0, 40],              // ahead of the nose on take-off
    [0.257, 1, 9, 7.5, 20, -4, 2.4, 0, 40],
    [0.269, 1, -10, 5.2, 19, -4, 2.8, 0, 38],         // circles above the clouds
    [0.284, 1, -29, 9.5, 12, 8, 0, -4, 42],           // behind the tail, Dubai ahead
    [0.302, 1, -11, 4.6, 19, -1, 2.6, -2, 42],
    [0.317, 1, -6.4, 2.4, 11, 0, 2.3, 0, 42],
    [0.334, 0, -6.3, 1.9, 1.6, -.4, 1.6, -1.7, 40],       // beside the steps as he comes down
    [0.356, 0, -4.8, 1.95, 4.7, 2.4, 1.65, -2.2, 40], // follows him along the hoarding
    [0.392, 0, -3.9, 1.5, 5, 1.9, 1.42, -2.5, 40],
    [0.424, 0, -4.4, 1.5, 5.4, 2.4, 1.36, -2.6, 40],
    [0.452, 0, -5.4, 4.6, 14, 4.6, 2.6, -4, 38],      // rises to see the eConnect building
    [0.490, 0, -4.4, 2.9, 13, .4, 2.7, -4, 38],
    [0.522, 0, -5.2, 1.5, 7, 3, 2.3, -2.2, 40],
    [0.556, 0, -3.8, 1, 6.8, 1.6, 2.4, -2.4, 42],     // low, looking up past him at the numbers
    [0.598, 0, -4.8, 2.1, 5.6, 2.6, 1.8, -2.6, 38],
    [0.638, 0, -3.7, 1.8, 5.8, 1.5, 1.75, -3, 38],    // close to the drawings
    [0.674, 0, -5.4, 2.2, 4.8, 3.4, 2, -1.4, 40],
    [0.700, 0, -7.2, 2.3, 1.7, 7, 2.6, -.2, 46],      // straight behind him, under the road signs
    [0.750, 0, -6.8, 2, 1.2, 7, 2.5, -.1, 46],
    [0.777, 0, -4.8, 3.4, 11.5, 1.2, -.3, 0, 40],
    [0.798, 0, -2.4, -.9, 14.8, .5, -1.85, 0, 38],     // drops below the street
    [0.830, 0, -2, -.7, 14.6, .4, -1.8, 0, 38],
    [0.850, 0, -3.8, 2.3, 8.4, .8, 1.1, -.5, 38],
    [0.874, 0, .6, 2, 6, .1, 1.1, -.8, 38],           // comes round behind the bench as he sits
    [0.904, 0, 3.1, 1.5, 3.3, -.3, 1.1, -1.2, 40],    // close over his shoulder
    [0.926, 0, 2.2, 1.7, 6.6, .3, 2.6, -8, 44],       // looks up: the drones are rising over the creek
    [0.950, 0, 2.5, 1.75, 9, 1.6, 4.3, -14, 46],
    [1.000, 0, 3.0, 1.9, 11.2, 2.3, 5.1, -14, 46]       // pulls back: him, his car, the city, his name in the sky
  ];

  // Smooth curve through the rows. It never overshoots a row.
  function splineAt(p) {
    p = clamp(p, 0, 1);
    let i = 0;
    while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++;
    const a = SHOTS[i], b = SHOTS[i + 1], o = SHOTS[i - 1], c = SHOTS[i + 2], h = b[0] - a[0], t = (p - a[0]) / h;
    const h1 = 2 * t * t * t - 3 * t * t + 1, h2 = t * t * t - 2 * t * t + t, h3 = -2 * t * t * t + 3 * t * t, h4 = t * t * t - t * t;
    const v = k => {
      const s = (b[k] - a[k]) / h, sa = o ? (a[k] - o[k]) / (a[0] - o[0]) : 0, sc = c ? (c[k] - b[k]) / (c[0] - b[0]) : 0;
      const ma = o ? (sa * s > 0 ? 2 * sa * s / (sa + s) : 0) : 0, mb = c ? (sc * s > 0 ? 2 * sc * s / (sc + s) : 0) : 0;
      return a[k] * h1 + ma * h * h2 + b[k] * h3 + mb * h * h4;
    };
    return { follow: smooth(lerp(a[1], b[1], t)), pos: [v(2), v(3), v(4)], look: [v(5), v(6), v(7)], fov: v(8) };
  }

  // The shot itself: the curve averaged over a short stretch of scroll, which rounds off every change of speed
  const TAPS = [[-1, .06], [-.66, .13], [-.33, .2], [0, .22], [.33, .2], [.66, .13], [1, .06]];
  function shotAt(p) {
    const r = Math.min(.011, p, 1 - p), o = { follow: 0, pos: [0, 0, 0], look: [0, 0, 0], fov: 0 };
    for (const [d, w] of TAPS) { const s = splineAt(p + d * r); o.follow += s.follow * w; o.fov += s.fov * w; for (let i = 0; i < 3; i++) { o.pos[i] += s.pos[i] * w; o.look[i] += s.look[i] * w; } }
    return o;
  }

  return { stateAt, paced, gazeAt, planeAt, shotAt, gaitAt, groundAt, clamp, smooth, lerp, BOARD, SWAP, LAND, SIT, KASHMIR, DUBAI, DOOR_X, BENCH_X, PLANE_Z, FLOOR };
});
