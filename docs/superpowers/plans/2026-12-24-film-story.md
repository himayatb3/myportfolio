# Film Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A scroll-played animated film: a character walks through Kashmir, flies to Dubai and sits down while the story finishes.

**Architecture:** One fixed SVG stage behind the existing chapter sections, which become captions. A pure module maps scroll progress to film state; one scrubbed GSAP timeline draws that state.

**Tech Stack:** HTML, CSS, inline SVG, vanilla JS, GSAP 3.15.1 + ScrollTrigger from jsDelivr. Tests: `node --test`, Playwright.

**Spec:** docs/superpowers/specs/2026-12-24-film-story-design.md

> **Changed during the build (24 Dec):** the user asked for 3D with camera movement. Tasks 2 to 5 were built with Three.js instead of SVG, with the same files and order; `film-map.js` also holds the aeroplane path and camera shots. GSAP is in `vendor/`.

## Global Constraints
- Static site, no build step; opening `index.html` runs it.
- GSAP pinned to 3.15.1.
- Résumé dialog text unchanged; chapter facts unchanged.
- Story mode only when `html.js` is set and `window.__story` becomes true within 8s.

## Review Focus
1. Portrait phone (390x844): character and captions never overlap (Task 6).
2. Fast jumps (Skip story, timeline dot, End key): character and scene match the destination (Task 6).
3. GSAP blocked or slow: readable page, no blank screen (Task 6).
4. Scrolling back: the flight reverses and he turns to face left (Tasks 1, 4).
5. Resize or rotate mid-story: same chapter stays in view (Task 6).

---

### Task 1: Film map
**Files:** Create `film-map.js`, `tests/film-map.test.js`
**Interfaces:** Produces `FilmMap.stateAt(p: number, direction: 1|-1): {set:'kashmir'|'flight'|'dubai', pose:'walk'|'fly'|'sit', facing:1|-1, x:number}`; `x` is the character's horizontal position, 0..1 of stage width. Browser global and CommonJS export.

- [ ] **Step 1: Write the failing test**
```js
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
```
- [ ] **Step 2:** `node --test tests/` fails: cannot find `../film-map.js`.
- [ ] **Step 3:** Implement. Boundaries: kashmir p<0.22, flight 0.22 to <0.32, dubai from 0.32, sit from 0.86.
- [ ] **Step 4:** `node --test tests/` passes.
- [ ] **Step 5:** Commit `add film map`.

### Task 2: Character
**Files:** Create `character.js`, `tests/browser.test.mjs`; Modify `index.html` (add `<svg id="film">`)
**Interfaces:** Produces `Character.mount(svg): {pose(name:'walk'|'sit', phase:number), place(x:number, facing:1|-1), el:SVGGElement}`. `phase` in cycles comes from distance walked, so legs stop when scrolling stops.

- [ ] **Step 1:** Test `character swings legs with phase`: `pose('walk',0)` and `pose('walk',0.25)` give different `transform` on `#leg-front`; `pose('sit',0)` bends `#knee-front` by 80 to 100 degrees.
- [ ] **Step 2:** `node --test tests/browser.test.mjs` fails: `Character is not defined`. The test serves jsDelivr GSAP requests from local `node_modules` (`npm i --no-save gsap@3.15.1 playwright`).
- [ ] **Step 3:** Draw a jointed side-view figure (torso, head, two-part arms and legs, backpack).
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Commit `add walking character`.

### Task 3: Kashmir and the walk-in
**Files:** Create `scenes.js`, `film.js`; Modify `index.html`, `style.css`, `script.js`
**Interfaces:** Produces `Scenes.build(svg): {kashmir, flight, dubai}` (each an `SVGGElement`); `Film.init(): void`, which makes one `gsap.timeline` with `scrollTrigger:{trigger:'.story', scrub:0.6}` and applies `FilmMap.stateAt`. Consumes Tasks 1 and 2.

- [ ] **Step 1:** Test `opens on Kashmir`: at progress 0.1, `#set-kashmir` has opacity 1, `#set-dubai` 0, and the character's box is inside the viewport.
- [ ] **Step 2:** Run it; fails: `#set-kashmir` not found.
- [ ] **Step 3:** Draw layered parallax Kashmir; restyle chapters as lower captions; `script.js` keeps résumé, captions and timeline, and loses the 3D tilt and floor.
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Commit `add Kashmir opening`.

### Task 4: Aeroplane transition
**Files:** Modify `scenes.js`, `film.js`, `tests/browser.test.mjs`
**Interfaces:** Consumes `Scenes.build`. Produces `#plane`.

- [ ] **Step 1:** Test `flight and rewind`: at 0.27 `#plane` is visible and the character hidden; scrolling back to 0.1 restores Kashmir and hides `#plane`.
- [ ] **Step 2:** Run it; fails: `#plane` not found.
- [ ] **Step 3:** Plane takes off, crosses the sky, clouds wipe the view, lands in Dubai.
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Commit `add flight to Dubai`.

### Task 5: Dubai and the bench
**Files:** Modify `scenes.js`, `film.js`, `style.css`, `tests/browser.test.mjs`
**Interfaces:** Consumes `Character.pose('sit', 0)`. Produces `#bench`.

- [ ] **Step 1:** Test `sits on the bench`: at 0.95 the character's box overlaps `#bench`, its knees are bent, and the contact links are visible and clickable.
- [ ] **Step 2:** Run it; fails: `#bench` not found.
- [ ] **Step 3:** Skyline with Burj Khalifa silhouette, water, palms; chapter IV to IX visuals sit above him; dusk falls as he sits.
- [ ] **Step 4:** Test passes.
- [ ] **Step 5:** Commit `add Dubai and ending`.

### Task 6: Phones, jumps and fallbacks
**Files:** Modify `film.js`, `style.css`, `index.html`, `README.md`, `tests/browser.test.mjs`

- [ ] **Step 1:** Tests:
  - `phone`: at 390x844, for every chapter, caption box and character box do not intersect.
  - `skip`: clicking `[data-skip]` ends with the character seated.
  - `no gsap`: with jsDelivr aborted, `html` loses class `js` and all 12 `.scene` are visible.
  - `reduced motion`: same readable page.
  - `resize`: rotating to 844x390 keeps the same `.hud-num` text.
- [ ] **Step 2:** Run; note which fail.
- [ ] **Step 3:** Fix each; add `ScrollTrigger.refresh()` with chapter restore on resize; update README (files to upload).
- [ ] **Step 4:** `node --test tests/` all pass; look at screenshots of each part at desktop and phone size.
- [ ] **Step 5:** Commit `handle phones and fallbacks`.
