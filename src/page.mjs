const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const STATUS = { full: 'Fully booked', open: 'Booking open', dated: 'Dates set', soon: 'Coming soon' }
const ASK = { full: 'Join the waiting list', open: 'Book a place', dated: 'Ask for a place', soon: 'Put my name down' }

export const page = ({ site, dates, work, images, prints, letters, lips, traced, url, demo, v }) => {
  const title = 'Terrie Titouu Tattoo | Handwriting and fine line tattoos, London'
  const description = 'Tattoo artist in London and abroad. Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together. Handwriting and fine line, in vegan ink.'
  const ogDescription = 'Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together.'
  const ogAlt = 'A red poster with the words “Guide me. I draw.” and Terrie Titouu, smiling, printed in black ink. Handwriting and fine line tattoos, London.'

  // a headline, as a drawing: the letters, and the line down the middle of each that uncovers them, stroke by stroke
  let made = 0
  const big = (text, tall = 1, takes = .9, after = 0) => {
    const wide = [...text].reduce((n, c) => n + letters.wide[c], 0), id = `w${++made}`
    let x = 0, shapes = '', pen = []
    for (const c of text) {
      if (letters.shape[c]) {
        shapes += `<path transform="translate(${x})" d="${letters.shape[c]}"/>`
        for (const [d, long] of letters.line[c]) pen.push([x, d, long])
      }
      x += letters.wide[c]
    }
    const all = pen.reduce((n, s) => n + s[2], 0)
    let run = 0
    const lines = pen.map(([x, d, long]) => {
      const t = `<path transform="translate(${x})" d="${d}" pathLength="1" style="--d:${(after + run / all * takes * .86).toFixed(2)}s;--t:${Math.max(.1, long / all * takes * 1.5).toFixed(2)}s"/>`
      run += long
      return t
    }).join('')
    return `<svg class="big" viewBox="2 -26 ${wide - 4} ${letters.cap + 52}"${tall > 1 ? ' preserveAspectRatio="none"' : ''} style="--r:${(wide / (letters.cap + 52) / tall).toFixed(3)}" aria-hidden="true" focusable="false"><mask id="${id}" maskUnits="userSpaceOnUse" x="-60" y="-90" width="${wide + 120}" height="${letters.cap + 180}">${lines}<rect x="-60" y="-90" width="${wide + 120}" height="${letters.cap + 180}" style="--d:${(after + takes * 1.1).toFixed(2)}s"/></mask><g mask="url(#${id})">${shapes}</g></svg>`
  }
  const picture = (id, sizes, alt, extra = 'loading="lazy"') => {
    const i = images[id]
    const set = (ext) => i.widths.map((w) => `img/${id}-${w}.${ext} ${w}w`).join(', ')
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="img/${id}-${i.widths.at(-1)}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" decoding="async" ${extra}></picture>`
  }
  const ratio = (id) => +(images[id].w / images[id].h).toFixed(4)
  const full = (id) => `img/${id}-${images[id].widths.at(-1)}.webp`
  const mark = (cls = '') => `<svg class="mark ${cls}" viewBox="${lips.viewBox}" aria-hidden="true" focusable="false"><path class="lips" fill-rule="evenodd" d="${lips.lips}"/><path class="bolt" d="${lips.bolt}"/></svg>`
  const mail = (subject, body = '') => `mailto:${site.email}?subject=${encodeURIComponent(subject)}${body ? `&amp;body=${encodeURIComponent(body)}` : ''}`

  // one tattoo on the whole screen: drawn huge, then the view pulls back to the arm it is on
  const scene = (s, first, second) => `
  <figure class="scene ${s.field}" data-ink="${s.id}" data-show="${s.show}" style="--r:${ratio(s.id)};--y:${s.show}">
    <div class="hold">
      <div class="cam">${picture(s.id, `max(100vw, ${Math.round(ratio(s.id) * 100)}vh)`, s.alt)}</div>
      <figcaption><span class="slip">${first}</span> <span class="slip two">${second}</span></figcaption>
    </div>
  </figure>`

  const tile = (t) => {
    const r = ratio(t.id), [px, py] = (t.at || '50% 50%').split(' ').map((n) => parseFloat(n) / 100), grow = Math.max(1, r)
    return `
    <li${t.big ? ' class="large"' : t.high ? ' class="high"' : ''}><a href="${full(t.id)}" data-open data-credit="${esc(t.from)}"${traced.has(t.id) ? ` data-ink="${t.id}"` : ''} data-px="${px}" data-py="${py}" style="--r:${r};--px:${px};--py:${py}"><span class="hold"><span class="cam">${picture(t.id, t.big ? `(min-width: 800px) ${Math.round(48 * grow)}vw, ${Math.round(94 * grow)}vw` : `(min-width: 800px) ${Math.round(24 * grow)}vw, ${Math.round(47 * grow)}vw`, t.alt)}</span></span><span class="slip">${esc(t.from)}</span></a></li>`
  }

  const stop = (s) => `
    <li data-place="${esc(s.place)}" data-status="${s.status}"${s.from ? ` data-from="${s.from}"` : ''}${s.to ? ` data-to="${s.to}"` : ''}>
      <p class="when">${esc(s.when)}</p>
      <h3>${esc(s.place)}${s.country ? ` <small>${esc(s.country)}</small>` : ''}</h3>
      <p class="status">${STATUS[s.status]}</p>
      <a${s.status === 'open' ? ' class="slip"' : ''} href="#book" data-go="${esc(s.place)}">${ASK[s.status]}<span class="sr">: ${esc(s.place)}</span></a>
    </li>`
  const soon = (s) => `
    <li><a href="#book" data-go="${esc(s.place)}"><b>${esc(s.place)}</b> <span>${esc([s.country, s.when].filter(Boolean).join('. '))}</span></a></li>`

  const ld = {
    '@context': 'https://schema.org', '@type': 'TattooParlor', name: site.name, url, image: `${url}og.jpg`, email: site.email, description: ogDescription,
    address: { '@type': 'PostalAddress', addressLocality: 'London', addressCountry: 'GB' },
    founder: { '@type': 'Person', name: 'Terrie Karam' }, sameAs: [site.instagram],
  }

  const links = [['tattoos', 'Tattoos'], ['how', 'How it works'], ['dates', 'Dates'], ['about', 'About'], ['sketches', 'Sketches']].map(([id, name]) => `<li><a href="#${id}">${name}</a></li>`).join('')

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${demo ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(ogDescription)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(ogDescription)}">
<meta name="twitter:image" content="${url}og.jpg">
<meta name="theme-color" content="#b80c35">
<link rel="icon" href="${url}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${url}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${url}apple-touch-icon.png">
<link rel="preload" href="fonts/Londrina-300.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Averia-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css?${v.css}">
<script>document.documentElement.classList.add('js');if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('moves')</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#tattoos">Skip to the tattoos</a>

<header class="top">
  <a class="name" href="#top">${mark()}<span>Terrie Titouu</span></a>
  <nav aria-label="Main">
    <ul class="row">${links}</ul>
    <details class="menu"><summary>Menu</summary><ul>${links}</ul></details>
    <a class="slip" href="#book">Book</a>
  </nav>
</header>

<main id="top">
<section class="poster red" aria-labelledby="poster-h">
  <h1 id="poster-h"><span class="sr">Guide me. I draw.</span>${big('GUIDE ME.', 1.5, .9, .1)}${big('I DRAW.', 1.5, .7, .8)}</h1>
  <div class="her" role="img" aria-label="Terrie, printed in black ink on red like a poster: big dark curls, a wide smile, chin on hand, and small red tattoos down one arm.">
    ${['skin', 'black'].map((i) => `<img class="lay-${i}" src="img/print-${i}-1600.webp" srcset="img/print-${i}-900.webp 900w, img/print-${i}-1600.webp 1600w" sizes="(min-width: 800px) max(50vw, 74vh), 120vw" width="${prints.print.w}" height="${prints.print.h}" alt="" fetchpriority="high">`).join('\n    ')}
  </div>
  <p class="soft">Handwriting and fine line tattoos, drawn with you.</p>
  <div class="bill">
    <p>I’m Terrie, a tattoo artist in London. Bring me a card, a note or a photo of someone you love.</p>
    <p class="next" data-next hidden></p>
    <p><a class="slip" href="#book">Book your tattoo</a></p>
  </div>
</section>

<section class="kind bone" id="tattoos" aria-labelledby="a-h">
  <header>
    <h2 id="a-h"><span class="sr">Handwriting</span>${big('HANDWRITING')}</h2>
    <p>Bring a birthday card, a postcard, a scrap of paper. I tattoo the words the way they were written.</p>
  </header>${scene(work.scene, `Written by ${esc(work.scene.words)}`, 'Tattooed by Terrie')}
  <ul class="wall">${work.handwriting.map(tile).join('')}
  </ul>
  <header>
    <h2><span class="sr">Pictures</span>${big('PICTURES')}</h2>
    <p>No words? Bring a picture. One on your phone is enough. I find the few lines that are really them.</p>
  </header>
  <ul class="wall">${work.pictures.map(tile).join('')}
  </ul>
  <ul class="wall more" id="more">${work.more.map(tile).join('')}
  </ul>
  <p class="all"><button class="slip ink" type="button" data-more aria-expanded="false" aria-controls="more">See ${work.more.length} more tattoos</button></p>
</section>

<section class="guide skin" id="how" aria-labelledby="guide-h">
  <header>
    <h2 id="guide-h"><span class="sr">We draw it together</span>${big('WE DRAW IT', 1, .6)}${big('TOGETHER', 1, .6, .5)}</h2>
    <div class="hands" data-drawn="hands" aria-hidden="true"><img src="img/ink-hands.webp" alt="" loading="lazy" decoding="async"></div>
  </header>
  <ol class="how">
    <li><h3>Your story</h3><p>Email me your idea and where it comes from. On the day, bring the card, the note or the photo with you.</p></li>
    <li><h3>Our drawing</h3><p>I only draw next to you, on the day of the session, so you get what you want.</p></li>
    <li><h3>Your tattoo</h3><p>It shouldn’t be that painful. My clients say I’m one of the softest tattoo artists they’ve had. Black or colour, always vegan ink.</p></li>
    <li><h3>Afterwards</h3><p>I cover it with second skin and email you the aftercare. A touch-up one to three months later is included in the price.</p></li>
  </ol>
</section>

<div class="booking">
<section class="dates black" id="dates" aria-labelledby="dates-h">
  <h2 id="dates-h"><span class="sr">Where I’ll be</span>${big('WHERE I’LL BE')}</h2>
  <ul class="stops" data-stops>${dates.stops.filter((s) => s.status !== 'soon').map(stop).join('')}
  </ul>
  <h3 class="later">Coming soon</h3>
  <ul class="soon">${dates.stops.filter((s) => s.status === 'soon').map(soon).join('')}
  </ul>
  <p class="wait">${esc(dates.waitingList)}</p>
</section>

<section class="book bone" id="book" aria-labelledby="book-h">
  <form action="mailto:${site.email}" method="post" enctype="text/plain" data-letter novalidate>
    <h2 id="book-h"><span class="sr">Book your tattoo.</span><label for="for"><span class="sr">My tattoo is for</span>${big('MY TATTOO IS FOR')}</label></h2>
    <input class="dedicate" id="for" name="for" autocomplete="off" placeholder="my grandma" maxlength="40" required>
    <p class="lead">Tell me who your tattoo is for, and this page writes me the email. I reply within 72 hours when bookings are open. Check your junk mail, please!</p>
    <div class="slots">
      <label class="all">What you’d like, and the story behind it <textarea name="story" rows="3" required></textarea></label>
      <label>Where on you <input name="where" required placeholder="inner forearm"></label>
      <label>Width in cm <input name="size" inputmode="decimal" required placeholder="8"></label>
      <label>Which city <select name="place" required><option value="">Choose a city</option>${dates.stops.map((s) => `<option value="${esc(s.place)}">${esc(s.place)}${s.status === 'full' ? ', waiting list' : ''}</option>`).join('')}</select></label>
      <label>Date of birth <input name="born" type="date" autocomplete="bday" required></label>
      <label class="wide">Your name <input name="name" autocomplete="name" required></label>
      <label class="wide">Your email <input name="email" type="email" autocomplete="email" required></label>
    </div>
    <p class="oops" role="alert" data-oops hidden></p>
    <p class="go"><button class="slip ink" type="submit">Write my email</button> <span>Your email app opens with it written. Attach photos of the card, the note or the picture, then press send.</span></p>
    <div class="sent" data-sent hidden tabindex="-1">
      <p><b>Your email is ready in your email app.</b> Attach your photos and press send.</p>
      <p>Nothing opened? <button type="button" data-copy>Copy the email</button> and send it to <a href="mailto:${site.email}">${site.email}</a>.</p>
    </div>
  </form>
</section>
</div>

<section class="about red" id="about" aria-labelledby="about-h">
  <div class="bio">
    <h2 id="about-h"><span class="sr">I’m Terrie</span>${big('I’M TERRIE')}</h2>
    <p>I was born in France and studied fashion, then interior design at art school in Paris. Friends kept asking me to draw tattoos for other artists to do. So I trained for three years and did them myself. Since then I’ve tattooed in Lebanon, Congo, Los Angeles and Paris.</p>
    <blockquote><p>It’s not just my design; it’s theirs, too.</p></blockquote>
    <h3>Clients you may know</h3>
    <p>${site.people.slice(0, -1).map(esc).join(', ')} and ${esc(site.people.at(-1))}.</p>
  </div>
  <div class="strip">
    ${[['alexandra-burke', 'With Alexandra Burke', 'Terrie and Alexandra Burke laughing with their arms round each other.'], ['the-vamps', 'With The Vamps', 'Terrie in the middle of a group of five, blowing a kiss and making a peace sign.'], ['connor-ball', 'Tattooing Connor Ball', 'Terrie, in black gloves, tattooing Connor Ball’s forearm as he watches.'], ['podcast', 'On the Nearly Weds podcast', 'Terrie in headphones at a microphone.']].map(([id, cap, alt]) => `<figure>${picture(id, '(min-width: 900px) 23vw, 46vw', alt)}<figcaption class="slip">${cap}</figcaption></figure>`).join('\n    ')}
  </div>
</section>

<section class="sketches bone" id="sketches" aria-labelledby="sketches-h">
  <header>
    <h2 id="sketches-h"><span class="sr">Sketches</span>${big('SKETCHES')}</h2>
    <p>My sketches, framed at A3 or printed on a bag. Pick one and I’ll email you the price.</p>
  </header>
  <ul class="rail">${work.sketches.map(([id, name]) => `
    <li><a href="${mail(`Your ${name} sketch`, `Hello Terrie,\n\nI’d like your ${name} sketch. Could you tell me the price, please?\n\nA3 poster or bag: \nMy name: \n`)}"><img src="img/${id}.webp" width="${images[id].w}" height="${images[id].h}" alt="Sketch of ${esc(name)}" loading="lazy" decoding="async"><span>${esc(name)}</span></a></li>`).join('')}
  </ul>
  <div class="bags">${picture('bags', '(min-width: 900px) 40vw, 100vw', 'Three cotton tote bags on a wooden floor, printed with red lips and a black lightning bolt, and the words “May the ART be with you.”')}<p>And the bags. <a href="${mail('Your tote bag', 'Hello Terrie,\n\nI’d like one of your bags. Could you tell me the price, please?\n\nMy name: \n')}">Ask about a bag</a></p></div>
</section>
</main>

<footer class="end black">
  ${mark('huge')}
  <p class="may"><span class="sr">May the ART be with you.</span>${big('MAY THE ART BE WITH YOU')}</p>
  <div class="foot">
    <p><a href="mailto:${site.email}">${site.email}</a><br><a href="${site.instagram}">${site.handle}</a></p>
    <p>Terrie Titouu Tattoo, London<br>Site by AlexWilder-Dev</p>
  </div>
</footer>

<dialog class="look" aria-label="Tattoo" data-look>
  <img alt="" data-look-img>
  <p class="slip" data-look-credit></p>
  <p class="move"><button type="button" class="slip" data-step="-1">Back</button> <button type="button" class="slip" data-step="1">Next</button> <button type="button" class="slip" data-shut>Close</button></p>
</dialog>

<script>window.INK = 'ink.json?${v.ink}'</script>
<script src="site.js?${v.js}" defer onerror="document.documentElement.classList.remove('moves')"></script>
</body>
</html>
`
}
