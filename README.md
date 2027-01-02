# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The idea

**Guide me, I draw.** Those are Terrie's words, and they are the whole business: people bring somebody's handwriting or a picture, and it is drawn with them and tattooed.

It is a printed **poster, drawn in fine line**, because that is what Terrie does. The portrait is the one bold thing. Everything round it is thin, and **the words stay plain**.

- **The headline draws itself** when the page opens, one stroke at a time, and then Terrie is printed: skin, then black. Every other headline is drawn as you reach it.
- **The tattoos draw themselves too.** Fourteen of them are written or drawn as you scroll to them, and then the photograph soaks through and it is on somebody's arm. The line is the real one, lifted out of each photograph.
- **Scrolling starts a drawing, it never holds one.** Each plays once and always finishes by itself in about three seconds. An earlier version tied the drawing to the scroll, and it looked broken whenever you stopped halfway.
- **Three inks:** red, black and Terrie's own skin tone, on cream paper with torn edges. The red tattoos and red lips on the portrait are not drawn: they are gaps where the red paper shows through.
- **About 8 screens on a laptop and 11 on a phone.** The bar never moves, links jump straight to their section, and Book is always in it.
- **Londrina Solid** in its thinnest cut for the headlines, close to a single line. One step firmer for buttons and labels. **Averia Serif Libre**, soft as worn metal type, for reading.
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
- **How a tattoo draws itself**: `level` is where the writing sits on the photo and how far it is turned. `high` puts the label at the top on small screens, when it would cover the tattoo. For the wide one, `scene`, `show` is how far down the photo to look. The speeds (`3200`, `3000`, `2400`, in thousandths of a second) are in `src/site.js`.
- **A new tattoo that draws itself**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs` and `python3 tools/ink.py name`. **Hold the result against the photograph, letter by letter.** If anything is lost, follow the line by eye and give the points as `hand`, as five of them already are. A tattoo without this is simply a photograph.
- **The poster print and the paper**: `python3 tools/poster.py`. **Rules and strips of paper**: `src/hand.mjs`.
- **Typefaces, and the headline letters as drawings**: `python3 tools/type.py DIR`.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py name`.
- **A new traced tattoo**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs` and `python3 tools/ink.py name`. **Hold the result against the photograph, letter by letter.** If anything is lost, follow the line by eye and give the points as `hand`, as four of them already are.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, the links, every drawing, the dates, the close-ups and the booking form. It makes sure no label or crop covers anybody's handwriting. It also stops at points all down the page, coming from above and from below, to make sure nothing is ever left half done. It needs Playwright and takes about 25 seconds.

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

Earlier designs are in the history: the handmade paper one at `5a27d6d`, a bolder poster with five scrolling tattoos at `e4c198e`, a plain cream page at `915d43a`, and the bold poster toned down, with one drawing, at `4d286db`.
