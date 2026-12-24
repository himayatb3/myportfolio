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
Video files, audio, 3D models, a build step, changes to the résumé text.

## Approaches
- **Drawn SVG film driven by GSAP ScrollTrigger (picked):** sharp, light, editable; illustrated look.
- Video scrubbed by scroll: photographic, but needs footage, heavy, stutters on phones.

## Builder's calls
The character is drawn (not a photo likeness). The sitting place is a bench on the Dubai waterfront.
