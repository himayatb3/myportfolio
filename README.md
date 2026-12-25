# Himayat Bhat's portfolio

A one-minute film with a title screen, and an animated résumé below it. No build step.

## Run
```
npx serve
```

## Files
- `index.html`: the film's titles, the title screen and the résumé text.
- `film.js`: the player. Titles are live text: `data-in` and `data-out` on each `.t` are beats of the music (90 a minute). `FOCUS` says where the man stands in each shot, so upright phones can follow him.
- `resume.js`: the report, the 980 windows, the 5,000 records, the English and Arabic example, the headings.
- `style.css`: colours are in `:root`.
- `assets/film-1080.mp4`, `film-720.mp4`: the film without titles. They load only after Play.
- `assets/menu.webp`, `share.jpg`: the title screen, the picture for shared links.
- `Himayat-Bhat-Resume.pdf`: the résumé people download. The same facts are in `index.html`, so change both.

## Without the film
Without JavaScript the film has the browser's own controls. With "reduce motion" on, the résumé does not animate. If the film cannot load, the page says so.

## Tests
```
npm i --no-save playwright && npx playwright install chromium
node --test tests/site.test.mjs
```

## Credits
- Film: scenes made with Canva and Google Flow, edited for this site. The aircraft's lettering was painted out.
- Music: written for this site. Orchestra samples from VS Chamber Orchestra: Community Edition and the Versilian Community Sample Library, both CC0, by Versilian Studios.
- Fonts, all SIL Open Font License 1.1: Big Shoulders by Patric King, Barlow by Jeremy Tribby, Noto Nastaliq Urdu by Google, Reem Kufi by Khaled Hosny.
