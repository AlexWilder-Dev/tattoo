# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The idea

**Guide me, I draw.** Those are Terrie's words, and they are the whole business: people bring somebody's handwriting or a picture, and it is drawn with them and tattooed.

It is set as a loud, hand-printed **poster**, with the quiet, tender tattoos inside it. The look does the shouting. **The words stay plain**, so nobody has to work out what Terrie does. An earlier version called the sections Side A, the tour and merch, and it made a tattoo artist sound like a band.

- **Three inks:** red, black and Terrie's own skin tone, on cream paper. Big flat colour, a little uneven, like a screen print.
- **The poster is printed in front of you.** Letters, then skin, then black. The red tattoos and red lips are not drawn: they are gaps where the red paper shows through.
- **Every handwritten line is the real one**, lifted out of the photograph. It is written huge and level, as on the card. Then the view turns and pulls back, and it is on somebody's arm.
- **Londrina Solid** for the headlines, which look cut out of paper with a knife, close to the "A head full of dreams" on Terrie's arm. **Averia Serif Libre**, soft as worn metal type, for reading.
- Only Terrie's own photographs, sketches and words.

## The order of the page

1. **Guide me. I draw.** Handwriting and fine line tattoos, drawn with you.
2. **Handwriting**: who wrote it, then the arm it is on. Written by her grandma, tattooed by Terrie.
3. **Pictures**: tattoos made from a photo or a drawing.
4. **We draw it together**: how a session works, then who Terrie is.
5. **Clients you may know.**
6. **Where I'll be**: cities and dates, with what is open and what is full.
7. **My tattoo is for...**: the booking form. It becomes an email to Terrie.
8. **Sketches**, and the bags.

Motion is off for visitors who prefer less of it. Without JavaScript the page is complete, minus the writing and the form's checks.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-02-20` to the address to see the page on another date.

## Common edits

- **Dates**: `content/dates.json`. `status` is `open`, `full`, `dated` or `soon`. A stop drops off by itself after its `to` date.
- **Email, Instagram, names**: `content/site.json`.
- **Tattoos and captions**: `content/work.json`. `scenes` fill the screen one at a time, `notes` is the list of handwriting, `picture` and `wall` are the Pictures section. `field` is the colour behind a scene.
- **How long each scene is held**: `320svh` after `.moves .scene` in `src/site.css`. Smaller is quicker.
- **The poster print, the worn letters and the level handwriting**: `python3 tools/poster.py`. **Rules and strips of paper**: `src/hand.mjs`.
- **Typefaces**: `python3 tools/type.py`, which also measures the letters so a headline can fill its line.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py name`.
- **A new traced tattoo**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs` and `python3 tools/ink.py name`. **Hold the result against the photograph, letter by letter.** If anything is lost, follow the line by eye and give the points as `hand`, as four of them already are.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, the poster, each tattoo, the dates, the close-ups and the booking form. It needs Playwright and takes about 25 seconds.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. The first time, set Settings, Pages, Source to GitHub Actions. For Terrie's own domain, build with `SITE_URL=https://www.terrietitouutattoo.com/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with Terrie:

- clients are happy for their photographs and private notes to be shown, the well-known ones included
- the tour dates, and whether Abidjan is open for booking
- who is in each sketch
- the headings on the page, which are ours apart from "Guide me. I draw."
- what the tattoos on Terrie's own arms say, which we read from a photograph
- whether an email with photos attached is the right way to take bookings, or a form that takes uploads, like the current one, is better
- the original, full-size photographs, above all the champagne arm, which fills the screen: the one on the current site is only 828 pixels wide
- a studio address and a guide price, if Terrie wants either shown

Fonts (Londrina Solid and Averia Serif Libre) under the SIL Open Font Licence.

The design before this one is at commit `5a27d6d`.
