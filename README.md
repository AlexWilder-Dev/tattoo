# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The idea

**Guide me, I draw.** Those are Terrie's words, and they are the whole business: people bring somebody's handwriting or a picture, and it is drawn with them and tattooed.

It is set as a hand-printed **poster**, with the quiet, tender tattoos inside it. The first screen does the shouting, the rest is calm, and **the words stay plain**, so nobody has to work out what Terrie does.

- **Three inks:** red, black and Terrie's own skin tone, on cream paper with torn edges. The red tattoos and red lips on the portrait are not drawn: they are gaps where the red paper shows through.
- **One tattoo is written in front of you.** "Love you xx", lifted out of the photograph, is written huge and level, as on the card. Then it turns and it is on somebody's arm. It plays once, by itself, in about three seconds.
- **Nothing follows the scroll.** Stop anywhere and the page is finished. An earlier version held five tattoos on screen and drew them as you scrolled. It was 30 screens long and looked broken whenever you stopped halfway.
- **About 8 screens on a laptop and 11 on a phone.** The bar never moves, links jump straight to their section, and Book is always in it.
- **Londrina Solid** for the headlines, which look cut out of paper with a knife, close to the "A head full of dreams" on Terrie's arm. **Averia Serif Libre**, soft as worn metal type, for reading.
- Only Terrie's own photographs, sketches and words.

## The order of the page

1. **Guide me. I draw.** What Terrie does, where booking is open, and the button.
2. **Handwriting**, then **Pictures**: eleven tattoos, many beside the note or photo they came from. "See more" opens the rest. Tap one to see it whole.
3. **We draw it together**: how a session works.
4. **Where I'll be** and **My tattoo is for...**, side by side. Picking a city fills it in on the form. The form becomes an email to Terrie.
5. **I'm Terrie**, with clients you may know.
6. **Sketches**, and the bags.

Motion is off for visitors who prefer less of it. Without JavaScript every tattoo and sketch is shown, and the form opens a plain email.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-02-20` to the address to see the page on another date.

## Common edits

- **Dates**: `content/dates.json`. `status` is `open`, `full`, `dated` or `soon`. A stop drops off by itself after its `to` date.
- **Email, Instagram, names**: `content/site.json`.
- **Tattoos and captions**: `content/work.json`. `handwriting` and `pictures` are the two grids, and `more` opens with the button. `big` makes one four times the size: keep one big to every four small, so the rows stay full. `at` says which part of the photo to keep when it is cropped square.
- **The tattoo that writes itself**: `scene` in the same file. `show` is how far down the photo to look, `level` is where the writing sits and how far it is turned. Its speed is the `3200` (thousandths of a second) in `src/site.js`.
- **The poster print, the paper and the worn letters**: `python3 tools/poster.py`. **Rules and strips of paper**: `src/hand.mjs`.
- **Typefaces**: `python3 tools/type.py`, which also measures the letters so a headline can fill its line.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py name`.
- **A new traced tattoo**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs` and `python3 tools/ink.py name`. **Hold the result against the photograph, letter by letter.** If anything is lost, follow the line by eye and give the points as `hand`, as four of them already are.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, the links, the drawing, the dates, the close-ups and the booking form. It also stops at points all down the page, coming from above and from below, to make sure nothing is ever left half done. It needs Playwright and takes about 20 seconds.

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
- the original, full-size photographs, above all the champagne arm, one of the biggest on the page: the one on the current site is only 828 pixels wide
- a studio address and a guide price, if Terrie wants either shown

Fonts (Londrina Solid and Averia Serif Libre) under the SIL Open Font Licence.

Earlier designs are in the history: the handmade paper one at `5a27d6d`, this poster with five scrolling tattoos at `e4c198e`, and a plain cream page at `915d43a`.
