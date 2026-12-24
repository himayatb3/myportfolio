# Himayat Bhat's portfolio

A 3D film that the scroll plays. One character walks through Srinagar in a pheran, seen from behind,, boards an aeroplane, lands in Dubai and walks past the work at NAFFCO until he sits down by the creek. Scrolling back rewinds it.

## Run
Open `index.html` in a browser. There is no install or build step.

## Files
- `index.html`: the captions and the full résumé.
- `style.css`: colours (in `:root`), type, captions, résumé sheet.
- `film-map.js`: where he, the aeroplane and the camera are at each point of the scroll. **Camera moves are the `SHOTS` table.**
- `character.js`: the character: build, clothes and walk. The walk is solved from the feet up, so planted feet don't slide.
- `Himayat-Bhat-Resume.pdf`: the résumé people download. It has the same text as the résumé in `index.html`, so change both.
- `scenes.js`: Kashmir, the aeroplane and Dubai, including every sign.
- `film.js`: lighting (the `MOODS` table), captions timeline, drawing.
- `script.js`: résumé button, chapter marks, skip, keyboard.
- `vendor/`: GSAP 3.15.1 with ScrollTrigger, and a trimmed Three.js. `fonts/`: Rakkas, Barlow, Barlow Condensed.

## Changing things
- **Caption text:** edit the `<section class="scene">` blocks in `index.html`. `data-len` is a chapter's share of the scroll. They must add up to 100, and moving a chapter boundary also means moving its signs in `scenes.js`.
- **Text on signs:** search for it in `scenes.js`. The same lists sit in `index.html` as `class="painted"` for screen readers, so change both.
- **Length of the film:** `SCREENS` in `script.js`.

## When the film can't play
With "reduce motion" on, without JavaScript, or without WebGL, the same captions show as a normal page with the résumé below. On slow devices the film lowers its resolution, then drops shadows.

## Tests
```
npm i --no-save playwright && npx playwright install chromium
node --test tests/film-map.test.js tests/browser.test.mjs
```

## Host
Upload everything except `docs/` and `tests/` to any static host.
