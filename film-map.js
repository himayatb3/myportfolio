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
  const TO_DOOR = 5.2;   // from the path to the aircraft door
  const FLOOR = 1.72;    // height of the cabin floor
  const PLANE_Z = -6.5;
  const KASHMIR = DOOR_X - START_X + TO_DOOR, DUBAI = BENCH_X + TO_DOOR;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  function stateAt(p, direction) {
    p = clamp(p, 0, 1);
    const set = p < BOARD ? 'kashmir' : p < LAND ? 'flight' : 'dubai';
    const pose = set === 'flight' ? 'fly' : p >= SIT ? 'sit' : 'walk';
    const facing = pose === 'walk' && direction < 0 ? -1 : 1;
    let walked, x, z, heading;                          // heading: 0 looks along the path, 90 looks away from the viewer
    if (p < LAND) {
      walked = KASHMIR * clamp(p / BOARD, 0, 1);
      const d = walked - (DOOR_X - START_X);
      x = Math.min(START_X + walked, DOOR_X); z = -Math.max(0, d);
      heading = 90 * smooth((d + .5) / 1);
    } else {
      walked = DUBAI * clamp((p - LAND) / (SIT - LAND), 0, 1);
      const d = walked - TO_DOOR;
      x = Math.max(0, d); z = Math.min(0, d);
      heading = -90 * (1 - smooth((d + .5) / 1)) + 90 * smooth((p - SIT) / .012);
    }
    const y = FLOOR * clamp((-z - 1.6) / 3.4, 0, 1);
    return { set, pose, facing, x, y, z, walked, heading };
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
    [0.000, 0, -9, 9.5, 27, 9, 4.5, -22, 40],         // over Dal Lake
    [0.035, 0, -4.5, 3.4, 11, 2.5, 1.7, -4, 38],      // swoops down to meet him
    [0.070, 0, 2.6, 1.5, 5.4, .3, 1.25, -.6, 36],     // walks beside him, low
    [0.105, 0, 6.2, 1.9, 2.6, -.2, 1.35, -.4, 36],    // looks back at his face, valley behind
    [0.140, 0, 3.4, 2.4, 7.2, .9, 1.7, -1.5, 38],
    [0.180, 0, -1.8, 1.7, 7.4, 1.6, 1.8, -2, 38],     // along the signposts
    [0.208, 0, -6.5, 2.9, 8.2, 2.5, 2.2, -5, 42],     // the aeroplane comes into view
    [0.226, 1, 15, 2.4, 17, -1, 2.8, 0, 42],
    [0.240, 1, 25, 5, 13, -1, 3, 0, 40],              // ahead of the nose on take-off
    [0.255, 1, 10, 7.5, 21, -4, 2.4, 0, 40],
    [0.268, 1, -10, 5.2, 19, -4, 2.8, 0, 38],         // circles above the clouds
    [0.284, 1, -30, 10, 12, 8, 0, -4, 42],            // behind the tail, Dubai ahead
    [0.302, 1, -9, 4.4, 20, -1, 2.6, -2, 42],
    [0.318, 1, 5.5, 1.5, 13, -1.5, 2.4, 0, 42],
    [0.332, 0, 5.4, 1.4, 6.8, 0, 1.5, -1.5, 40],      // meets him at the steps
    [0.352, 0, -3.2, 1.8, 6.6, 1.8, 1.6, -3, 40],     // along the hoarding
    [0.390, 0, 1.2, 1.7, 7.6, .8, 1.6, -3, 40],
    [0.420, 0, 6.8, 2.1, 5.4, -1.2, 1.6, -2.6, 40],   // looks back down it
    [0.448, 0, 2, 5.6, 16.5, 5.4, 2.6, -4, 38],       // rises to see the eConnect building
    [0.490, 0, .4, 2.8, 14.2, .5, 2.7, -4, 38],
    [0.522, 0, -3.4, 1.2, 8, 3.2, 2.3, -2, 40],
    [0.560, 0, 1.2, .75, 8.4, .4, 2.5, -2, 42],       // low, looking up at the numbers
    [0.598, 0, 4.4, 2, 7, 2.6, 1.7, -2.4, 38],
    [0.640, 0, .2, 1.8, 6.6, .5, 1.75, -3, 38],       // close to the drawings
    [0.676, 0, -4, 2.3, 7, 3, 2, -1.4, 40],
    [0.700, 0, -7.4, 2.3, 1.7, 7, 3.1, -.2, 44],        // behind him, under the road signs
    [0.750, 0, -7, 2, 1.2, 7, 2.9, -.1, 44],
    [0.776, 0, -2.5, 3.6, 12, 1.2, -.4, 0, 40],
    [0.798, 0, .6, -.8, 14.5, .5, -1.5, 0, 38],       // drops below the street
    [0.832, 0, 1.4, -.6, 14.2, .4, -1.4, 0, 38],
    [0.852, 0, 4.6, 1.8, 7.8, 1, 1, -.5, 38],
    [0.874, 0, 3.6, 1.5, -4.6, 0, .95, .2, 40],       // from the water, as he sits
    [0.900, 0, 5.6, 1.7, 1.2, -.3, 1.05, -.4, 40],
    [0.935, 0, 2.6, 2.1, 6.6, -.4, 1.5, -5, 42],      // over his shoulder to the skyline
    [1.000, 0, 1.2, 3.1, 9.6, .2, 3, -14, 42]      // pulls back
  ];

  // Smooth curve through the rows. It never overshoots a row.
  function shotAt(p) {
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

  return { stateAt, planeAt, shotAt, clamp, smooth, lerp, BOARD, SWAP, LAND, SIT, KASHMIR, DUBAI, DOOR_X, BENCH_X, PLANE_Z, FLOOR };
});
