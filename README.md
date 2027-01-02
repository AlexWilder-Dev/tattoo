# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The idea

**Guide me, I draw.** Those are Terrie's words, and they are the whole business: people bring somebody's handwriting or a picture, and it is drawn with them and tattooed.

The site is there to get bookings, so it is short and calm. The tattoos do the talking.

- **Terrie's own theme, made by hand.** A cream page under a dark bar, like the site they have now. On it, paper with torn edges, buttons cut from strips, and one bold thing: Terrie, printed in red, black and skin tone.
- **Nothing moves as you scroll.** Stop anywhere and the page is finished. An earlier version tied each drawing to the scroll, and it looked broken whenever you stopped halfway.
- **About 6 screens on a laptop and 10 on a phone.** The version before was 30. Links jump straight there, and Book is always in the bar.
- **Averia Serif Libre**, soft as worn metal type, for headings and reading. **Londrina Solid**, cut like paper, for the name, the buttons and small headings.
- Only Terrie's own photographs, sketches and words.

## The order of the page

1. **Guide me. I draw.** What Terrie does, where booking is open, and the button.
2. **Your tattoo, your story, your design**: ten tattoos, many beside the note or photo they came from. "See all" opens the rest. Tap one to see it whole.
3. **We draw it together**: how a session works.
4. **About me**, with clients you may know.
5. **Where I'll be** and **Book your tattoo**, side by side. Picking a city fills it in on the form. The form becomes an email to Terrie.
6. **Sketches**, and the bags.

Without JavaScript every tattoo and sketch is shown and the links work. The form opens a plain email.

## Preview

```sh
node build.mjs
python3 -m http.server 8000 -d dist
```

Add `?now=2027-02-20` to the address to see the page on another date.

## Common edits

- **Dates**: `content/dates.json`. `status` is `open`, `full`, `dated` or `soon`. A stop drops off by itself after its `to` date.
- **Email, Instagram, names**: `content/site.json`.
- **Tattoos and captions**: the `tattoos` list in `content/work.json`. The order there is the order on the page. `first` is how many show before "See all". `big` makes one four times the size: keep one big to every four small, so the rows stay full. `at` says which part of the photo to keep when it is cropped square.
- **Sketches**: the `sketches` list in the same file.
- **Photos**: put the original in `research/photos/`, add a line to `PHOTOS` in `tools/images.py`, then run `python3 tools/images.py name`.
- **Colours and sizes**: the top of `src/site.css`. **Cut strips and drawn lines**: `src/hand.mjs`.
- **Terrie's printed portrait and the paper**: `python3 tools/poster.py`.
- **Typefaces**: `python3 tools/type.py DIR`.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, the links, the dates, the close-ups and the booking form. It also stops at points all down the page, coming from above and from below, to make sure nothing is ever left half done. It needs Playwright and takes about 15 seconds.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. The first time, set Settings, Pages, Source to GitHub Actions. For Terrie's own domain, build with `SITE_URL=https://www.terrietitouutattoo.com/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with Terrie:

- clients are happy for their photographs and private notes to be shown, the well-known ones included
- the tour dates, and whether Abidjan is open for booking
- who is in each sketch
- the headings on the page, which are ours apart from "Guide me. I draw." and "Your tattoo, your story, your design"
- whether an email with photos attached is the right way to take bookings, or a form that takes uploads, like the current one, is better
- the original, full-size photographs, above all the champagne arm, the biggest picture on the page: the one on the current site is only 828 pixels wide
- a studio address and a guide price, if Terrie wants either shown

Fonts (Londrina Solid and Averia Serif Libre) under the SIL Open Font Licence.

Earlier designs are in the history: the handmade paper one at `5a27d6d`, the poster with the scrolling tattoos at `e4c198e`.
