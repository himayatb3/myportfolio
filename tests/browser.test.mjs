// Needs Playwright somewhere on NODE_PATH or installed here: npm i --no-save playwright
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.m4a': 'audio/mp4' };
let browser, server, base;
before(async () => {
  server = http.createServer((q, r) => {
    const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  }).listen(0);
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
});
after(async () => { await browser.close(); server.close(); });

async function open(size = [1440, 900], opts = {}, prep) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, ...opts });
  page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(() => { window.__filmStill = true; });  // positions only, no drawing: quick without a graphics card
  if (prep) await prep(page);
  await page.goto(base); if (opts.javaScriptEnabled !== false) await page.waitForFunction(() => !document.documentElement.classList.contains('js') || document.documentElement.classList.contains('playing'), null, { timeout: 60000 }); await page.waitForTimeout(200);
  return page;
}
async function go(page, p) {
  await page.evaluate(p => { const t = document.querySelector('.story'); scrollTo({ top: p * (t.offsetHeight - innerHeight), behavior: 'instant' }); }, p);
  await settled(page);
}
const settled = page => page.waitForFunction(() => {
  const t = document.querySelector('.story'), want = scrollY / (t.offsetHeight - innerHeight);
  return Math.abs(+document.querySelector('#film').dataset.p - want) < .0006;
}, null, { timeout: 25000 });
const data = page => page.evaluate(() => ({ ...document.querySelector('#film').dataset }));

test('he swings his legs, sits down, and his laptop comes out', async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const { man } = window.__film, v = new THREE.Vector3(), foot = () => { man.foot('L', v); return v.x; }; man.place(0, 0, 0, 0);
    man.pose({ phase: 0, amp: 1, stride: man.stride }); const a = foot(), standing = man.head(v).y; man.pose({ phase: .5, amp: 1, stride: man.stride }); const b = foot(); man.pose({ phase: 0, sit: 1, time: 0 });
    return { a, b, standing, sitting: man.head(v).y, lap: man.lap.visible };
  });
  assert.ok(Math.abs(r.a - r.b) > .4, JSON.stringify(r)); assert.ok(r.standing - r.sitting > .3 && r.lap, JSON.stringify(r)); await page.close();
});
test('hood, mask, hoodie and boots are all on him', async () => {
  const page = await open(); assert.deepEqual(await page.evaluate(() => Object.keys(window.__film.man.mats).sort()), ['boots', 'hoodie', 'mask', 'skin', 'trousers']); await page.close();
});
test('a planted foot stays planted, and feet never sink or stretch', async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const v = new THREE.Vector3(), c = window.__film.man, out = { slip: 0, low: 9, planted: 0, stairs: 0 };
    for (const [set, from, to, door] of [['kashmir', .02, .2199, FilmMap.DOOR_X], ['dubai', .3201, .6, 0]]) {
      const last = {};
      for (let p = from; p < to; p += .00005) {
        const s = FilmMap.stateAt(p, 1), g = FilmMap.gaitAt(s.walked, set), h = s.heading * Math.PI / 180, stairs = s.z < -.6;
        c.pose({ phase: g.phase, amp: 1, stride: g.stride, time: 0, high: stairs ? d => FilmMap.groundAt(s.x + Math.cos(h) * d, s.z - Math.sin(h) * d, door) - s.y : undefined }); c.place(s.x, s.y, s.z, s.heading);
        for (const k of ['R', 'L']) {
          const q = c.legs[k], t = ((g.phase - q.from) % 1 + 1) % 1 / (q.upto - q.from), step = Math.floor(g.phase - q.from), on = t > .15 && t < .85; c.foot(k, v);
          const floor = FilmMap.groundAt(v.x, v.z, door); if (!stairs) out.low = Math.min(out.low, v.y - floor);
          if (on && Math.abs(s.heading) < .01 && !stairs) { if (last[k] && last[k].n === step) out.slip = Math.max(out.slip, Math.hypot(v.x - last[k].x, v.y - last[k].y)); else last[k] = { x: v.x, y: v.y, n: step }; out.planted++; }
          if (stairs && on) out.stairs = Math.max(out.stairs, Math.abs(v.y - .09 - floor));
        }
      }
    }
    return out;
  });
  assert.ok(r.planted > 200 && r.slip < .035, JSON.stringify(r)); assert.ok(r.low > .05, JSON.stringify(r)); assert.ok(r.stairs < .14, JSON.stringify(r));
  await page.close();
});
test('mouse-wheel notches give smooth motion', async () => {
  const page = await open(); await go(page, .1);
  const jumps = await page.evaluate(async () => {
    const ps = []; let on = true; const rec = () => { ps.push([performance.now(), +document.querySelector('#film').dataset.p]); if (on) requestAnimationFrame(rec); }; rec();
    for (let i = 0; i < 6; i++) { scrollBy({ top: 120, behavior: 'instant' }); await new Promise(r => setTimeout(r, 130)); } await new Promise(r => setTimeout(r, 900)); on = false;
    let back = 0; for (let i = 1; i < ps.length; i++) back = Math.max(back, ps[i - 1][1] - ps[i][1]); return { back, moved: ps.at(-1)[1] - ps[0][1], biggest: Math.max(...ps.slice(1).map((q, i) => q[1] - ps[i][1])) };
  });
  assert.ok(jumps.moved > .015 && jumps.back <= .0001 && jumps.biggest < jumps.moved * .3, JSON.stringify(jumps)); await page.close();
});
test('résumé matches the PDF', async () => {
  const page = await open(); const res = await page.request.get(base + 'Himayat-Bhat-Resume.pdf'); assert.ok(res.ok());
  assert.equal(await page.locator('#resume article').count(), 2); assert.ok((await page.textContent('#resume')).includes('central notification service')); await page.close();
});
test('opens in Kashmir with him in view', async () => {
  const page = await open(); await go(page, .1); const d = await data(page);
  assert.equal(d.set, 'kashmir');
  const [l, t, r, b] = d.man.split(',').map(Number); assert.ok(l > 0 && r < 1440 && t > 0 && b < 900, d.man);
  assert.deepEqual(page.errors, []); await page.close();
});
test('flight and rewind', async () => {
  const page = await open(); await go(page, .25); let d = await data(page);
  assert.equal(d.pose, 'fly'); assert.equal(d.man, '');
  await go(page, .29); assert.equal((await data(page)).set, 'dubai');
  await go(page, .1); d = await data(page); assert.equal(d.set, 'kashmir'); assert.equal(d.pose, 'walk');
  await page.close();
});
test('sits down at the end and the contact links work', async () => {
  const page = await open(); await go(page, 1); assert.equal((await data(page)).pose, 'sit');
  await page.locator('.contact a').first().click({ trial: true, timeout: 3000 });
  await page.locator('.end-actions .btn').click(); assert.ok(await page.locator('#resume').evaluate(d => d.open));
  await page.close();
});
for (const size of [[390, 844], [360, 640], [844, 390], [1440, 900], [1024, 768]])
  test(`captions stay clear of him at ${size.join('x')}`, async () => {
    const page = await open(size);
    const chapters = await page.evaluate(() => { let a = 0; return [...document.querySelectorAll('.scene')].flatMap(s => { const l = +s.dataset.len, o = [.25, .55, .85].map(k => [s.className, (a + l * k) / 100]); a += l; return o; }); });
    const bad = [];
    for (const [name, p] of chapters) {
      if (p > .218 && p < .325) continue;              // he is in the aeroplane
      await go(page, p);
      const hit = await page.evaluate(() => {
        const [l, t, r, b] = document.querySelector('#film').dataset.man.split(',').map(Number);
        const scene = [...document.querySelectorAll('.scene')].find(s => +getComputedStyle(s).opacity > .9);
        if (!scene) return 'no caption';
        if (r < 0 || l > innerWidth || b < 0 || t > innerHeight) return document.querySelector('#film').dataset.p < .03 ? null : 'he is off screen ' + [l, t, r, b];
        for (const e of scene.querySelectorAll('.title,.body,.place,.contact a,.end-actions>*')) {
          const g = document.createRange(); g.selectNodeContents(e);
          for (const q of g.getClientRects()) if (q.width && q.left < r && q.right > l && q.top < b && q.bottom > t) return `${e.className} [${[q.left, q.top, q.right, q.bottom].map(Math.round)}] over [${[l, t, r, b]}]`;
          const m = document.querySelector('.radar'), c = m.getBoundingClientRect(), shown = !document.documentElement.matches('.high,.ending');
          if (shown) for (const q of g.getClientRects()) if (q.left < c.right && q.right > c.left && q.top < c.bottom && q.bottom > c.top) return e.className + ' under the map';
          if (e.getBoundingClientRect().right > innerWidth) return e.className + ' too wide';
        }
        return null;
      });
      if (hit) bad.push(`${name} ${p}: ${hit}`);
    }
    assert.deepEqual(bad, []); await page.close();
  });
test('skip ends with him seated', async () => {
  const page = await open(); await page.click('[data-skip]');
  await page.waitForFunction(() => document.querySelector('#film').dataset.pose === 'sit' && document.querySelector('.hud-num').textContent === 'Contact', null, { timeout: 25000 });
  await page.close();
});
test('Page Down moves one chapter', async () => {
  const page = await open(); await page.keyboard.press('PageDown');
  await page.waitForFunction(() => document.querySelector('.hud-num').textContent === 'Srinagar', null, { timeout: 5000 }); await page.close();
});
const readable = page => page.evaluate(() => !document.documentElement.classList.contains('js') && [...document.querySelectorAll('.scene,.painted li,.strata dd,.resume h4')].every(s => { const c = getComputedStyle(s), b = s.getBoundingClientRect(); return c.visibility === 'visible' && c.opacity === '1' && b.height > 10; }));
test('no gsap: readable page', async () => {
  const page = await open(undefined, {}, p => p.route('**/gsap.min.js', r => r.abort()));
  assert.ok(await readable(page)); assert.equal(await page.locator('.scene').count(), 12); await page.close();
});
test('no WebGL: readable page', async () => {
  const page = await open(undefined, {}, p => p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, c, a) => /webgl/.test(a[0]) ? null : Reflect.apply(f, c, a) }); }));
  assert.ok(await readable(page)); await page.close();
});
test('graphics context lost mid-story: readable page, résumé still closes', async () => {
  const page = await open(); await go(page, .56);
  await page.evaluate(() => document.querySelector('#resume').showModal());
  await page.evaluate(() => document.querySelector('#film canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForFunction(() => !document.documentElement.classList.contains('js'), null, { timeout: 5000 });
  await page.waitForTimeout(300); assert.ok(await readable(page));
  assert.ok(await page.evaluate(() => document.querySelector('.story').offsetHeight < 9000 && !document.querySelector('#resume').matches(':modal')));
  await page.setViewportSize({ width: 700, height: 900 }); await page.waitForTimeout(300); assert.ok(await readable(page));
  await page.close();
});
for (const file of ['world.js', 'man.js', 'kit.js', 'film.js', 'finale.js', 'radar.js', 'leaf.webp', 'man.bin', 'srinagar.webp']) test(`missing ${file}: readable page and working résumé button`, async () => {
  const page = await open(undefined, {}, p => p.route('**/' + file, r => r.abort()));
  assert.ok(await readable(page)); await page.click('.hud-btn'); await page.waitForTimeout(200); assert.ok(await page.evaluate(() => scrollY > 500)); await page.close();
});
test('film still starts when the 3D library is slow', async () => {
  const page = await open(undefined, {}, p => p.route('**/three.min.js', async r => { await new Promise(k => setTimeout(k, 3600)); await r.continue(); }));
  await page.waitForFunction(() => window.__film, null, { timeout: 30000 }); assert.ok(await page.evaluate(() => document.documentElement.classList.contains('js'))); await page.close();
});
test('the page stays put behind the open résumé', async () => {
  const page = await open(); await go(page, .3); const y = await page.evaluate(() => scrollY);
  await page.click('.hud-btn'); await page.mouse.move(200, 400); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 900); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => scrollY), y); await page.close();
});
test('three quick Page Downs move three chapters', async () => {
  const page = await open(); for (let i = 0; i < 3; i++) { await page.keyboard.press('PageDown'); await page.waitForTimeout(100); }
  await page.waitForFunction(() => document.querySelector('.hud-num').textContent === 'Flight', null, { timeout: 6000 }); await page.close();
});
test('reduced motion and no JavaScript: readable page', async () => {
  let page = await open(undefined, { reducedMotion: 'reduce' }); assert.ok(await readable(page)); await page.close();
  page = await open(undefined, { javaScriptEnabled: false }); assert.ok(await page.locator('.s-end .contact').isVisible()); await page.close();
});
test('rotating the phone keeps the chapter', async () => {
  const page = await open([390, 844]); await go(page, .56);
  const a = await page.textContent('.hud-num'); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1200);
  assert.equal(await page.textContent('.hud-num'), a); await settled(page); await page.close();
});

test('sound loads only when asked, follows the place, and turns off', async () => {
  const page = await browser.newPage(), asked = []; page.on('request', r => { if (r.url().includes('/sound/')) asked.push(r.url()); });
  await page.addInitScript(() => { window.__filmStill = true; }); await page.goto(base); await page.waitForFunction(() => window.__film, null, { timeout: 60000 }); assert.equal(asked.length, 0);
  await page.click('.listen'); await page.waitForFunction(() => window.Sound.on && document.querySelector('.listen span').textContent !== 'Loading sound', null, { timeout: 20000 });
  assert.equal(asked.length, 8); assert.equal(await page.getAttribute('.hud .sound', 'aria-pressed'), 'true');
  const [a, b, c] = await page.evaluate(() => [Sound.levels(.1, 0), Sound.levels(.6, 0), Sound.levels(1, 0)]);
  assert.ok(a.srinagar > .5 && a.dubai === 0 && b.dubai > .5 && b.srinagar === 0 && c.finale > .5 && c.dubai === 0, JSON.stringify([a, b, c]));
  await page.click('.hud .sound'); await page.waitForFunction(() => !window.Sound.on); assert.equal(await page.getAttribute('.listen', 'aria-pressed'), 'false'); await page.close();
});
test('sound that will not load leaves the film running', async () => {
  const page = await open(undefined, {}, p => p.route('**/sound/*', r => r.abort())); await page.click('.listen');
  await page.waitForFunction(() => /play here/.test(document.querySelector('.listen span').textContent), null, { timeout: 8000 });
  await go(page, .5); assert.equal((await data(page)).set, 'dubai'); assert.deepEqual(page.errors, []); await page.close();
});
test('without sound.js the film plays and the sound buttons go', async () => {
  const page = await open(undefined, {}, p => p.route('**/sound.js', r => r.abort())); await go(page, .5);
  assert.equal(await page.locator('[data-sound]').count(), 0); assert.equal((await data(page)).set, 'dubai'); await page.close();
});
test('the map names the place he is in', async () => {
  const page = await open(); for (const [p, n] of [[.1, 'Dal Lake, Srinagar'], [.27, 'Srinagar to Dubai'], [.5, 'Dubai Creek']]) { await go(page, p); assert.equal(await page.textContent('.radar p'), n); } await page.close();
});
