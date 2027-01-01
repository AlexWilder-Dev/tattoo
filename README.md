# Terrie Titouu Tattoo

Website for Terrie Titouu Tattoo, a London tattoo artist known for handwriting and fine line, drawn with the client on the day.

Plain static HTML, CSS and one script, built from a few content files. No framework, no libraries, nothing to install.

**Live:** https://alexwilder-dev.github.io/tattoo/ (once it is on `main` and Pages is switched on, see Deploying)

## The look

Taken from Terrie's own work and posters:

- **Paper, ink, skin.** Each tattoo starts as a blank sheet. Scroll and it is drawn in ink; keep scrolling and the photograph soaks through like watercolour, with the real tattoo exactly under the line. Every line is traced from a real tattoo.
- **Made by hand.** Torn edges, pulled pen lines, pressed blocks of ink and a sheet with some tooth to it. Nothing is perfectly straight.
- **White** and **ink black**, with the **red** of the lips-and-bolt mark used sparingly.
- **IM Fell DW Pica**, a printer's type from the 1600s with its uneven inked edges left in. Real handwriting is the only handwriting on the page, so there is no script font.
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
- **Edges, lines and paper**: `src/hand.mjs`, and `python3 tools/paper.py`.
- **Photos**: put the original in `research/photos/`, then `python3 tools/images.py name`.
- **A new traced tattoo**: add its crop to `content/pieces.json`, then `python3 tools/trace.py name --proof proofs` and check the line sits on the ink.
- **Link preview and icons**: `node tools/cards.mjs`.

`node tools/check.mjs` opens the built page in a browser and tests every screen size, each drawing, the dates and the letter. It needs Playwright and takes about 15 seconds.

## Visit ping

Set a repository variable called `NTFY_TOPIC` (Settings, Secrets and variables, Actions, Variables) and the next build tells that [ntfy.sh](https://ntfy.sh) topic the first time someone opens the page. Without it, the ping is left out. Add `?v=name` to the link you send to see who opened it. Open the site once with `#me` on the end so your own visits aren't counted.

## Deploying

`.github/workflows/pages.yml` builds and publishes to GitHub Pages on every push to `main`. The first time, set Settings, Pages, Source to GitHub Actions. For Terrie's own domain, build with `SITE_URL=https://www.terrietitouutattoo.com/`; that also drops the `noindex` tag the demo carries.

## Before it goes live

Where every fact came from is in [`research/notes.md`](research/notes.md). To confirm with Terrie:

- clients are happy for their photographs and private notes to be shown, the well-known ones included
- the tour dates, and whether Abidjan is open for booking
- who is in each sketch
- whether an email with photos attached is the right way to take bookings, or a form that takes uploads, like the current one, is better
- a studio address and a guide price, if Terrie wants either shown

Fonts (IM Fell DW Pica, with figures from Averia Serif Libre) under the SIL Open Font Licence.
