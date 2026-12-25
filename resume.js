/* The résumé: the numbers and the steps move with the scroll. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), all = (s, r) => [...(r || document).querySelectorAll(s)], clamp = v => Math.min(1, Math.max(0, v)), part = (p, a, b) => clamp((p - a) / (b - a)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) document.documentElement.classList.add('still');
  const through = el => { const r = el.getBoundingClientRect(), h = innerHeight; return clamp(-r.top / Math.max(1, r.height - h)); }, near = el => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };

  /* ---------- The report ---------- */
  const journey = $('.journey'), steps = all('.steps li'), k = (el, v, n) => el.style.setProperty(n || '--k', v.toFixed(3)), w1 = all('.r1 .w'), w3 = all('.r3 .w'), route = $('.route'), signs = all('.signs svg'), stamp = $('.stamp');
  function report() {
    const p = through(journey), at = Math.min(4, Math.floor(p * 5.2)); steps.forEach((li, i) => li.classList.toggle('now', i === at));
    w1.forEach((w, i) => k(w, part(p, .02 + i * .06, .09 + i * .06))); const r = part(p, .20, .33); k(route, r); k(route, part(p, .32, .36), '--e');
    w3.forEach((w, i) => k(w, part(p, .39 + i * .05, .44 + i * .05))); signs.forEach((s, i) => k(s, part(p, .59 + i * .055, .64 + i * .055))); k(stamp, Math.pow(part(p, .80, .84), .6));
  }

  /* ---------- 980 windows ---------- */
  const city = $('.city'), cv = $('.city canvas'), count = $('.count'), TOTAL = 980, FIRST = 550; let g = null, W = 0, H = 0, towers = [], win = [], shown = -1;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function build() {
    const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W) return; cv.width = W * d; cv.height = H * d; g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    // The skyline is laid out so that it has exactly the windows it needs, whatever the screen
    const r = rng(77), narrow = W < 700, n = narrow ? 9 : 17, base = H * .985, top = H * (narrow ? .60 : .56); towers = []; win = [];
    const shape = Array.from({ length: n }, (_, i) => ({ c: 3 + Math.floor(r() * 3), t: .38 + .62 * r() * (.55 + .45 * Math.sin((i + .7) / n * Math.PI)) })); shape[Math.floor(n * .62)] = { c: 4, t: 1.12, spire: 1 };
    const cols = shape.reduce((s, b) => s + b.c + .8, -.8), u = W * (narrow ? .94 : .90) / cols; let rows = shape.map(b => b.t), sum = shape.reduce((s, b) => s + b.c * b.t, 0), f = TOTAL / sum; rows = shape.map(b => Math.max(4, Math.round(b.t * f)));
    const tall = Math.max(...rows), v = Math.min(u * 1.25, (H * (narrow ? .36 : .42)) / tall); let x = (W - cols * u) / 2;
    shape.forEach((b, i) => { const h = (rows[i] + 1.4) * v; towers.push({ x: x - u * .18, y: base - h, w: b.c * u + u * .36, h, spire: b.spire }); for (let a = 0; a < rows[i]; a++) for (let c = 0; c < b.c; c++) win.push([x + (c + .22) * u, base - h + (a + 1) * v, u * .56, v * .54, i]); x += (b.c + .8) * u; });
    // Trim or add on the tallest tower, to land on the exact number
    while (win.length > TOTAL) win.splice(Math.floor(r() * win.length), 1); let q = 0; while (win.length < TOTAL) { const o = towers[q++ % towers.length], z = win.filter(m => m[4] === (q - 1) % towers.length); const last = z[z.length - 1]; win.push([last[0], o.y + v * .28, u * .56, v * .3, last[4]]); }
    const mid = W * .56; win = win.map(m => ({ m, s: r(), left: m[0] })).sort((a, b) => a.left - b.left); win = [...win.slice(0, FIRST).sort((a, b) => a.s - b.s), ...win.slice(FIRST).sort((a, b) => a.s - b.s)].map(o => o.m); shown = -1; void mid; void top;
  }
  function lights() {
    if (!g) build(); if (!g) return; const p = still ? 1 : part(through(city), .04, .86), n = Math.round(p * TOTAL); if (n === shown) return; shown = n;
    g.clearRect(0, 0, W, H); for (const t of towers) { g.fillStyle = '#0c1d2d'; g.fillRect(t.x, t.y, t.w, t.h + H); if (t.spire) { g.fillRect(t.x + t.w * .3, t.y - t.w * .5, t.w * .4, t.w * .5); g.fillRect(t.x + t.w * .47, t.y - t.w * 1.5, t.w * .06, t.w); } }
    win.forEach((m, i) => { g.fillStyle = i < n ? (i < FIRST ? '#f7b254' : '#74d2cd') : '#17324a'; g.fillRect(m[0], m[1], m[2], m[3]); });
    count.textContent = n >= TOTAL ? '980+' : n;
  }

  /* ---------- 100 milliseconds, at real speed ---------- */
  const grid = $('.fast canvas'), load = $('[data-load]'), G = grid.getContext('2d'), CX = 100, CY = 50; let busy = false;
  const cells = n => { G.fillStyle = '#cddae1'; G.clearRect(0, 0, 800, 400); for (let i = 0; i < CX * CY; i++) { if (i === n) G.fillStyle = '#d7e2e8'; if (i < n) G.fillStyle = i % 7 === 3 ? '#a8430f' : i % 3 ? '#1b4a66' : '#2f6f86'; G.fillRect(i % CX * 8 + .5, Math.floor(i / CX) * 8 + .5, 6.6, 6.6); } };
  function run() { if (busy) return; busy = true; cells(0); setTimeout(() => { const t0 = performance.now(); (function f(t) { const p = clamp((t - t0) / 100); cells(Math.round(p * CX * CY)); if (p < 1) requestAnimationFrame(f); else { busy = false; load.textContent = 'Load them again'; } })(t0); }, 420); }
  cells(still ? CX * CY : 0); load.addEventListener('click', run);

  /* ---------- English and Arabic ---------- */
  const screen = $('.screen'), words = all('[data-ar]', screen), langs = all('[data-lang]'); words.forEach(w => { w.dataset.en = w.textContent; });
  function speak(l) {
    if (screen.lang === l) return; const moved = all('nav,.pane,.pane>*', screen), was = moved.map(e => e.getBoundingClientRect()); screen.lang = l; screen.dir = l === 'ar' ? 'rtl' : 'ltr'; words.forEach(w => { w.textContent = w.dataset[l]; }); langs.forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
    if (!still && screen.animate) moved.slice(0, 2).forEach((e, i) => { const r = e.getBoundingClientRect(); e.animate([{ transform: `translateX(${was[i].left - r.left}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  }
  langs.forEach(b => b.addEventListener('click', () => { auto = false; speak(b.dataset.lang); })); let auto = !still;

  // Each of these two shows itself once, when it is reached
  if ('IntersectionObserver' in window && !still) { const once = (el, f) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); f(); } }, { threshold: .75 }); o.observe(el); }; once(grid, run); once(screen, () => setTimeout(() => auto && speak('ar'), 900)); }

  /* ---------- Headings gain weight as they arrive ---------- */
  const heads = all('main h2:not(#h-city)').map(el => ({ el, text: el.textContent, w: 0 }));
  function lines() {                                       // break each heading where it breaks at full weight, then keep those breaks
    for (const o of heads) {
      const el = o.el; el.textContent = o.text; el.style.fontWeight = 900; const t = el.firstChild, g = document.createRange(), out = []; let y = null, a = 0;
      for (const m of o.text.matchAll(/\S+/g)) { g.setStart(t, m.index); g.setEnd(t, m.index + 1); const q = g.getBoundingClientRect().top; if (y !== null && Math.abs(q - y) > 4) { out.push(o.text.slice(a, m.index)); a = m.index; } y = q; } out.push(o.text.slice(a));
      el.textContent = ''; out.forEach(s => { const l = document.createElement('span'); l.className = 'ln'; l.textContent = s; el.append(l); }); o.w = 0;
    }
  }
  function weigh() { const v = innerHeight; for (const o of heads) { const r = o.el.getBoundingClientRect(); if (r.top > v + 80 || r.bottom < -80) continue; const w = Math.round(160 + 740 * part(1 - r.top / v, .04, .42)); if (w !== o.w) { o.w = w; o.el.style.fontWeight = w; } } }
  const rows = all('.projects li'), sun = $('.sunrise'); if (!still && 'IntersectionObserver' in window) rows.forEach(li => { li.style.setProperty('--k', 0); const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { li.style.setProperty('--k', 1); o.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' }); o.observe(li); });
  const rise = () => { const b = sun.getBoundingClientRect(); sun.style.setProperty('--k', part(1 - b.top / innerHeight, .3, 1.35).toFixed(3)); };

  /* ---------- Scroll ---------- */
  let queued = false; const update = () => { queued = false; if (!still && near(journey)) report(); if (near(city)) lights(); if (!still) { weigh(); if (near(sun)) rise(); } };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 120) { g = null; } if (!still && innerWidth !== wide) { wide = innerWidth; lines(); } ask(); }); let wide = innerWidth; if (document.fonts) document.fonts.ready.then(() => { if (!still) lines(); ask(); }); update();
})();
