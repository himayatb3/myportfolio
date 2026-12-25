# Film story: design

## Intent
Turn the scroll story into an animated film a recruiter keeps watching: one character travels through it while scrolling.

## What the viewer sees
| Part | Scene behind him | What he does | Existing chapters |
|---|---|---|---|
| 1 | Kashmir: snow peaks, lake, shikara, chinar trees | walks in from the left | Prologue, I |
| 2 | Same valley | walks on as the booking flow assembles | II |
| 3 | Sky; an aeroplane carries the view from valley to city | boards, flies | III (first half) |
| 4 | Dubai: skyline, water, palms | steps out and walks past each story | III to IX |
| 5 | Dubai waterfront at dusk, a bench | sits down, opens a laptop | X, Epilogue |

After he sits, the last chapters keep playing around him.

## Goals
- Scrolling is the play head: forward plays, back rewinds, stopping leaves him standing.
- Chapter wording becomes short captions; facts do not change.
- Résumé button, Skip story, timeline dots, Page Up/Down keep working.
- Reduced motion, no JavaScript, or GSAP failing to load: the normal readable page.
- Works on a portrait phone.

## Non-goals
Video files, audio, a build step, changes to the résumé text.

## Approaches
- **3D film: Three.js world and camera, scrubbed by GSAP ScrollTrigger (picked, asked for by Himayat on 24 Dec):** real depth and camera moves; heavier than drawings.
- Flat SVG drawings: built first, then replaced (commit "flat illustrated version").
- Video scrubbed by scroll: photographic, but needs footage, heavy, stutters on phones.

## Builder's calls
The character is modelled (not a photo likeness). The palette and signs replace the old black-and-lime look, and captions are plain first person. The sitting place is a bench on the Dubai waterfront.

## Change of direction, 24 December 2026: realistic
Himayat asked for the film to look real, like a game such as GTA, with a hood and a half-face mask, instead of drawn. The story, captions, path, scroll behaviour and fallbacks above still hold. What changed:
- **How:** still live 3D, not a pre-made video, so the text stays sharp, phones get a proper portrait frame and rewinding is instant.
- **Him:** a modelled body with simulated hoodie and trousers, motion-captured walk. The pheran is gone: he wears the hoodie in both places, seen from behind.
- **Places:** Srinagar at dawn in mist; Dubai at night after rain. Far mountains, clouds and skyline are pictures rendered beforehand.
- **Cost:** about 5 MB of assets, a loading bar, and no more opening from disk.
