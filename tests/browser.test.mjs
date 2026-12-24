// Needs Playwright somewhere on NODE_PATH or installed here: npm i --no-save playwright
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let browser, server, base;
before(async () => {
  server = http.createServer((q, r) => {
    const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  }).listen(0);
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
});
after(async () => { await browser.close(); server.close(); });

async function open(size = [1440, 900], opts = {}, prep) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, ...opts });
  page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
  if (prep) await prep(page);
  await page.goto(base); await page.waitForTimeout(200);
  return page;
}
async function go(page, p) {
  await page.evaluate(p => { const t = document.querySelector('.story'); scrollTo({ top: p * (t.offsetHeight - innerHeight), behavior: 'instant' }); }, p);
  await settled(page);
}
const settled = page => page.waitForFunction(() => {
  const t = document.querySelector('.story'), want = scrollY / (t.offsetHeight - innerHeight);
  return Math.abs(+document.querySelector('#film').dataset.p - want) < .0006;
}, null, { timeout: 15000 });
const box = (page, s) => page.locator(s).first().boundingBox();
const vis = (page, s) => page.evaluate(s => getComputedStyle(document.querySelector(s)).visibility, s);

test('character swings legs with phase and bends his knees to sit', async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.append(s);
    const c = Character.mount(s), t = q => c.el.querySelector(q).getAttribute('transform');
    c.pose('walk', 0); const a = t('#leg-front'); c.pose('walk', .25); const b = t('#leg-front');
    c.pose('sit', 0); return { a, b, knee: +t('#knee-front').match(/rotate\((.+)\)/)[1] };
  });
  assert.notEqual(r.a, r.b); assert.ok(r.knee >= 80 && r.knee <= 100);
  await page.close();
});
test('opens on Kashmir with the character in view', async () => {
  const page = await open(); await go(page, .1);
  assert.equal(await vis(page, '#set-kashmir'), 'visible'); assert.equal(await vis(page, '#set-dubai'), 'hidden');
  const b = await box(page, '#traveller'); assert.ok(b.x > 0 && b.x + b.width < 1440 && b.y > 0 && b.y + b.height < 900);
  assert.equal(await page.locator('#traveller').getAttribute('data-dress'), 'kashmir');
  assert.deepEqual(page.errors, []); await page.close();
});
test('flight and rewind', async () => {
  const page = await open(); await go(page, .27);
  assert.equal(await vis(page, '#plane'), 'visible'); assert.equal(await vis(page, '#actor'), 'hidden');
  await go(page, .1);
  assert.equal(await vis(page, '#set-kashmir'), 'visible'); assert.equal(await vis(page, '#plane'), 'hidden'); assert.equal(await vis(page, '#actor'), 'visible');
  await page.close();
});
test('aeroplane fits a phone screen in flight', async () => {
  const page = await open([390, 844]); await go(page, .26);
  const b = await box(page, '#plane'); assert.ok(b.x > -25 && b.x + b.width < 415, JSON.stringify(b)); await page.close();
});
test('sits on the bench and the contact links work', async () => {
  const page = await open(); await go(page, 1);
  assert.equal(await page.locator('#film').getAttribute('data-pose'), 'sit');
  const m = await box(page, '#traveller'), b = await box(page, '#bench');
  assert.ok(m.x < b.x + b.width && m.x + m.width > b.x && m.y + m.height > b.y);
  assert.ok(+(await page.evaluate(() => document.querySelector('#traveller #knee-front').getAttribute('transform').match(/rotate\((.+)\)/)[1])) > 80);
  await page.locator('.contact a').first().click({ trial: true, timeout: 3000 });
  await page.locator('.end-actions .btn').click(); assert.ok(await page.locator('#resume').evaluate(d => d.open));
  await page.close();
});
for (const size of [[390, 844], [360, 640], [844, 390], [1440, 900], [1024, 768]])
  test(`captions stay clear of him at ${size.join('x')}`, async () => {
    const page = await open(size);
    const chapters = await page.evaluate(() => { let a = 0; return [...document.querySelectorAll('.scene')].map(s => { const l = +s.dataset.len, m = (a + l * .8) / 100; a += l; return [s.className, m]; }); });
    for (const [name, p] of chapters) {
      await go(page, p);
      const hit = await page.evaluate(() => {
        const man = document.querySelector('#body').getBoundingClientRect();
        if (getComputedStyle(document.querySelector('#actor')).visibility === 'hidden') return null;
        const scene = [...document.querySelectorAll('.scene')].find(s => +getComputedStyle(s).opacity > .9);
        if (!scene) return 'no caption';
        for (const e of scene.querySelectorAll('.title,.body,.place,.contact a,.end-actions>*')) {
          const g = document.createRange(); g.selectNodeContents(e);
          for (const r of g.getClientRects()) if (r.width && r.left < man.right && r.right > man.left && r.top < man.bottom && r.bottom > man.top) return e.className + ' ' + r.bottom + '>' + man.top;
          if (e.getBoundingClientRect().right > innerWidth) return e.className + ' too wide';
        }
        return null;
      });
      assert.equal(hit, null, name + ': ' + hit);
    }
    await page.close();
  });
test('skip ends with him seated', async () => {
  const page = await open(); await page.click('[data-skip]');
  await page.waitForFunction(() => document.querySelector('#film').dataset.pose === 'sit' && document.querySelector('.hud-num').textContent === 'Contact', null, { timeout: 15000 });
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
test('reduced motion and no JavaScript: readable page', async () => {
  let page = await open(undefined, { reducedMotion: 'reduce' }); assert.ok(await readable(page)); await page.close();
  page = await open(undefined, { javaScriptEnabled: false }); assert.ok(await page.locator('.s-end .contact').isVisible()); await page.close();
});
test('rotating the phone keeps the chapter', async () => {
  const page = await open([390, 844]); await go(page, .56);
  const a = await page.textContent('.hud-num'); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1200);
  assert.equal(await page.textContent('.hud-num'), a); await settled(page); await page.close();
});
