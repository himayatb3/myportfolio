/* The small map in the corner: the shore, the airfield, the promenade, the work along it, and him. No borders, only the ground he walks on. */
(function () {
  'use strict';
  const M = window.FilmMap, { clamp, lerp } = M;
  const SPOTS = [[8.5, 'Incidents'], [21.6, 'eConnect'], [30.8, 'Numbers'], [44.2, 'Rebuild'], [59, 'Near misses'], [70, 'Stack'], [78, 'Bench']];
  function mount(cv, name) {
    const g = cv.getContext('2d'); let last = -1, lastP = -1, W = 0, H = 0, k = 1, said = '';
    const line = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); };
    function man(x, y, h) { g.save(); g.translate(x, y); g.rotate(-h * Math.PI / 180); g.fillStyle = '#fff8ea'; g.strokeStyle = '#0a0f15'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 6); g.lineTo(-3, 0); g.lineTo(-6, -6); g.closePath(); g.stroke(); g.fill(); g.restore(); }
    function draw(p, s, P, heading, t) {
      if (t - last < .07 && t >= last && Math.abs(p - lastP) < .004) return; last = t; lastP = p;
      const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); if (!r.width) return; if (cv.width !== Math.round(r.width * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } W = r.width; H = r.height; g.setTransform(d, 0, 0, d, 0, 0);
      const fly = P.air > .5 || s.pose === 'fly', dubai = p >= .29, where = fly ? 'Srinagar to Dubai' : dubai ? 'Dubai Creek' : 'Dal Lake, Srinagar'; if (where !== said) { said = where; name.textContent = where; }
      g.fillStyle = '#10171e'; g.fillRect(0, 0, W, H);
      if (fly) {                                       // the crossing, as a line between two dots
        const y = H * .56, a = 20, b = W - 20, q = clamp((p - .2215) / (.317 - .2215), 0, 1), at = u => [lerp(a, b, u), y - Math.sin(Math.PI * u) * H * .28]; g.setLineDash([3, 5]); line('#7d8b97', 2, Array.from({ length: 30 }, (_, i) => at(i / 29))); g.setLineDash([]); line('#f0a75a', 2.5, Array.from({ length: 30 }, (_, i) => at(i / 29 * q)));
        g.fillStyle = '#fff8ea'; for (const u of [0, 1]) { g.beginPath(); g.arc(...at(u), 4, 0, 7); g.fill(); } const [x0, y0] = at(q), [x1, y1] = at(Math.min(1, q + .02)); man(x0, y0, -Math.atan2(y1 - y0, x1 - x0 || 1) * 57.3); return; }
      k = Math.max(1.9, W / 78); const cx = s.x + 9, X = x => W / 2 + (x - cx) * k, Y = z => H * .56 + z * k, box = (c, x0, x1, z0, z1) => { g.fillStyle = c; g.fillRect(X(x0), Y(z0), (x1 - x0) * k, (z1 - z0) * k); };
      if (!dubai) {
        g.fillStyle = '#29373a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c4a5c'; g.beginPath(); g.moveTo(0, -2); for (let i = 0; i <= 40; i++) { const x = cx + (i / 40 - .5) * W / k; g.lineTo(X(x), Y(-9.6 + Math.sin(x * .21) * .7 + Math.sin(x * .57 + 1) * .3)); } g.lineTo(W, -2); g.fill();
        box('#3d434a', 17.3, 200, -9, 2.6); line('#b7a88c', 3, [[X(-80), Y(0)], [X(24), Y(0)]]); box('#cfc4ad', 4.6, 5.4, -2.6, -1.6); box('#cfc4ad', 4.6, 5.4, 1.6, 2.6); g.fillStyle = '#4f8f97'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X(13.2 + i * 2.05), Y(-1.95), 2, 0, 7); g.fill(); }
        g.save(); g.translate(X(24 - 5), Y(-6.5)); g.scale(k, k); g.fillStyle = '#e6eaec'; g.beginPath(); g.ellipse(-1.4, 0, 11, 1.4, 0, 0, 7); g.fill(); g.fillRect(-2, -12, 2.4, 24); g.fillRect(-11, -3.6, 1.5, 7.2); g.restore();
      } else {
        g.fillStyle = '#23292f'; g.fillRect(0, 0, W, H); box('#173a4c', -400, 400, -200, -8.8); box('#4a4742', -400, 400, -8.6, 3); box('#2f343a', -400, 400, 3, 14); box('#1a1f24', 63.4, 76.6, 2, 34); box('#363c43', -40, 63, 19, 40); box('#363c43', 78, 175, 19, 40); g.setLineDash([5, 6]); line('#6c7178', 1, [[0, Y(8.4)], [W, Y(8.4)]]); g.setLineDash([]);
        for (const [a, b, z0, z1] of [[4.2, 12.8, -3, -2.2], [17.5, 25.7, -8, -4], [29, 32.6, -3.4, -2.6], [39.5, 48.9, -6, -3.3]]) box('#8b8378', a, b, z0, z1); line('#5a5f66', 2, [[X(-6), Y(0)], [X(M.BENCH_X), Y(0)]]); line('#f0a75a', 2.5, [[X(Math.min(0, s.x)), Y(0)], [X(s.x), Y(0)]]);
        g.font = "600 13px 'Barlow Condensed',Arial,sans-serif"; g.textAlign = 'center'; const near = SPOTS.reduce((a, b) => Math.abs(b[0] - s.x - 2) < Math.abs(a - s.x - 2) ? b[0] : a, 1e9); for (const [x, n] of SPOTS) { const past = s.x > x - 2, q = X(x); if (q < -30 || q > W + 30) continue; g.fillStyle = past ? '#f0a75a' : '#aab4bd'; g.beginPath(); g.arc(q, Y(-1.2), 3.4, 0, 7); g.fill(); if (x === near) { g.fillStyle = '#fff8ea'; g.fillText(n, clamp(q, 34, W - 34), Y(-10.4)); } }
      }
      man(X(s.x), Y(s.z), heading);
    }
    return { draw };
  }
  window.Radar = { mount };
})();
