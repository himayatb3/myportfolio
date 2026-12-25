# Himayat Bhat's portfolio

A film that the scroll plays, drawn live in 3D. A man in a hoodie and half-face mask walks along a lake shore in Srinagar at dawn, boards an aircraft, lands in Dubai at night and walks past the work at NAFFCO until he sits down by the creek. A chinar leaf travels with him, and at the end drones draw it over the creek, then the aircraft, the API count and his name. Scrolling back rewinds it. Sound is off until the visitor turns it on.

## Run
The film loads its models and pictures over HTTP, so it needs a local server:
```
npx serve
```
Opened straight from disk, `index.html` shows the plain page instead.

## Files
- `index.html`: the captions and the full résumé.
- `style.css`: colours (in `:root`), type, captions, résumé sheet.
- `film-map.js`: where he, the aircraft and the camera are at each point of the scroll. **Camera moves are the `SHOTS` table.**
- `film.js`: loading, light (the `MOODS` table), captions timeline, camera, depth of field, bloom and colour.
- `man.js`: how he moves. The walk is motion capture with planted feet; the cloth shapes were simulated beforehand. The name on his back is drawn here.
- `world.js`: Srinagar, the aircraft and Dubai, including every sign.
- `kit.js`: surfaces, wet ground, water, fog, trees, lettering, lit rooms.
- `finale.js`: the leaf, the drones and the rain. **What the drones draw, and when, is `put(...)` and `STAGES`.**
- `radar.js`: the small map.
- `sound.js`: the soundtrack, and which layer plays where (`levels`).
- `script.js`: résumé button, chapter marks, skip, keyboard.
- `assets/`: his model, the car, textures, and the far views (`srinagar`, `clouds`, `dubai`), which were rendered beforehand. About 5 MB, plus 2.5 MB of sound that loads only when it is turned on. **Keep `assets/CREDITS.md`: some licences ask for it.**
- `Himayat-Bhat-Resume.pdf`: the résumé people download. It has the same text as the résumé in `index.html`, so change both.
- `vendor/`: GSAP 3.15.1 with ScrollTrigger, and Three.js r187 with postprocessing and N8AO, packed by `vendor/build.mjs`. `fonts/`: Barlow and Barlow Condensed, with one word each from Noto Nastaliq Urdu (سری نگر) and Reem Kufi (دبي). Changing either word needs a new font file.

## Changing things
- **Caption text:** edit the `<section class="scene">` blocks in `index.html`. `data-len` is a chapter's share of the scroll. They must add up to 100, and moving a chapter boundary also means moving its signs in `world.js`.
- **Text on signs:** search for it in `world.js`. The same lists sit in `index.html` as `class="painted"` for screen readers, so change both.
- **Where he slows down and what he looks at:** `PAUSES` and `WORK` in `film-map.js`.
- **The page on his laptop:** `assets/page.webp`, a capture of the résumé section. Replace it when the résumé changes.
- **Length of the film:** `SCREENS` in `script.js`.
- **Hoodie, trousers, mask and boot colours:** `mats` in `man.js`.

## When the film can't play
With "reduce motion" on, without JavaScript, without WebGL, or if a file is missing, the same captions show as a normal page with the résumé below. Phones get a lighter version. On any device that can't keep up, the film gives up sharpness first, then depth of field, soft shading, reflections and shadows.

## Tests
```
npm i --no-save playwright && npx playwright install chromium
node --test tests/film-map.test.js tests/browser.test.mjs
```

## Host
Upload everything except `docs/` and `tests/` to any static host.
