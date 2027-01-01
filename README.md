# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The look

Taken from Terrie's own work and posters:

- **Paper, ink, skin.** Each tattoo starts as a blank sheet of cotton paper. Scroll and it is drawn in ink; keep scrolling and the photograph soaks through like watercolour, with the real tattoo exactly under the line. The ink is lifted out of the photograph itself, so it has the weight and the gaps of Terrie's own line.
- **Made by hand, and made well.** The sheets have soft, uneven edges and sit a little crooked. Photographs stop where a brush would have stopped. The dark section is a wash of black ink, and two of Terrie's own drawings draw themselves in the margins.
- **Off-white** and **ink black**, with the **red** of the lips-and-bolt mark used sparingly.
- **IM Fell**, a family of book types from the 1600s with ink-softened corners: Double Pica for headings, DW Pica for text. Real handwriting is the only handwriting on the page, so there is no script font.
- Only Terrie's own photographs and sketches.

## The page

1. **First screen**: "The champagne is on me." is written out, then becomes the tattoo it came from.
2. **In their own hand**: six pieces of family handwriting.
3. **From a picture**: portraits, pets and hands.
4. **Guide me, I draw**: how a session works, and who Terrie is.
5. **Arms you might know**: the well-known clients.
6. **Where I'll be**: London and the tour, with what is open and what is full.
7. **Write to me**: the booking form is a letter with gaps. It becomes an email to Terrie.
8. **Or hang it up**: the sketches and bags.

Motion is off for visitors who prefer less of it. Without JavaScript the page is complete, minus the drawing and the letter's checks.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-02-20` to the address to see the page on another date. The opening plays once per visit; open a new tab to see it again.

## Common edits

- **Dates**: `content/dates.json`. `status` is `open`, `full`, `dated` or `soon`. A stop drops off by itself after its `to` date.
- **Email, Instagram, names**: `content/site.json`.
- **Tattoos and captions**: `content/work.json`. Each row under `words` and `pictures` is drawn together.
- **How long each drawing is held**: the `svh` heights after `.moves` in `src/site.css`. Smaller is quicker.
- **Paper, photo edges and the ink wash**: `python3 tools/paper.py`. **Rules, underlines and buttons**: `src/hand.mjs`.
- **Typefaces**: `python3 tools/type.py`, which also fixes the spacing between words.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py name`.
- **A new traced tattoo**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs`, check the line sits on the ink, and run `python3 tools/ink.py name` to lift the ink itself.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, each drawing, the dates and the letter. It needs Playwright and takes about 25 seconds.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. The first time, set Settings, Pages, Source to GitHub Actions. For Terrie's own domain, build with `SITE_URL=https://www.terrietitouutattoo.com/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with Terrie:

- clients are happy for their photographs and private notes to be shown, the well-known ones included
- the tour dates, and whether Abidjan is open for booking
- who is in each sketch
- whether an email with photos attached is the right way to take bookings, or a form that takes uploads, like the current one, is better
- the original, full-size photographs, above all the champagne arm on the first screen: the one on the current site is only 828 pixels wide
- a studio address and a guide price, if Terrie wants either shown

Fonts (IM Fell Double Pica and DW Pica, with figures from Averia Serif Libre) under the SIL Open Font Licence.
