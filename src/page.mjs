const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const STATUS = { full: 'Fully booked', open: 'Booking open', dated: 'Dates set', soon: 'Coming soon' }
const ASK = { full: 'Join the waiting list', open: 'Book this one', dated: 'Ask for a place', soon: 'Put my name down' }

export const page = ({ site, dates, work, images, print, lips, url, demo, v }) => {
  const title = 'Terrie Titouu Tattoo | Handwriting and fine line tattoos, London'
  const description = 'Tattoo artist in London and abroad. Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together. Handwriting and fine line, in vegan ink.'
  const ogDescription = 'Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together.'
  const ogAlt = '“Guide me. I draw.” Handwriting and fine line tattoos, London. Beside it, Terrie Titouu, smiling, printed in black ink on red.'

  const picture = (id, sizes, alt, extra = 'loading="lazy"') => {
    const i = images[id]
    const set = (ext) => i.widths.map((w) => `img/${id}-${w}.${ext} ${w}w`).join(', ')
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="img/${id}-${i.widths.at(-1)}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" decoding="async" ${extra}></picture>`
  }
  const full = (id) => `img/${id}-${images[id].widths.at(-1)}.webp`
  const mark = (cls = '') => `<svg class="mark ${cls}" viewBox="${lips.viewBox}" aria-hidden="true" focusable="false"><path class="lips" fill-rule="evenodd" d="${lips.lips}"/><path class="bolt" d="${lips.bolt}"/></svg>`
  const mail = (subject, body = '') => `mailto:${site.email}?subject=${encodeURIComponent(subject)}${body ? `&amp;body=${encodeURIComponent(body)}` : ''}`

  const tattoo = (t) => `
    <li${t.big ? ' class="big"' : ''}><a href="${full(t.id)}" data-open data-credit="${esc(t.from)}">
      ${picture(t.id, t.big ? '(min-width: 900px) 48vw, 100vw' : '(min-width: 900px) 24vw, 50vw', t.alt, `loading="lazy"${t.at ? ` style="object-position: ${t.at}"` : ''}`)}
      <span>${esc(t.from)}</span>
    </a></li>`

  const stop = (s) => `
    <li data-place="${esc(s.place)}" data-status="${s.status}"${s.from ? ` data-from="${s.from}"` : ''}${s.to ? ` data-to="${s.to}"` : ''}>
      <h3>${esc(s.place)}${s.country ? `<small><i>, </i>${esc(s.country)}</small>` : ''}</h3>
      <p class="when">${esc(s.when)}</p>
      <p class="status">${STATUS[s.status]}</p>
      <a href="#book" data-go="${esc(s.place)}">${ASK[s.status]}<span class="sr">: ${esc(s.place)}</span></a>
    </li>`
  const soon = (s) => `<li><a href="#book" data-go="${esc(s.place)}">${esc(s.place)}</a> <span>${esc(s.place === 'France' ? s.country : s.when)}</span></li>`

  const links = [['tattoos', 'Tattoos'], ['how', 'How it works'], ['about', 'About'], ['dates', 'Dates'], ['sketches', 'Sketches']].map(([id, name]) => `<li><a href="#${id}">${name}</a></li>`).join('')

  const ld = {
    '@context': 'https://schema.org', '@type': 'TattooParlor', name: site.name, url, image: `${url}og.jpg`, email: site.email, description: ogDescription,
    address: { '@type': 'PostalAddress', addressLocality: 'London', addressCountry: 'GB' },
    founder: { '@type': 'Person', name: 'Terrie Karam' }, sameAs: [site.instagram],
  }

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
<link rel="preload" href="fonts/Londrina-900.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Averia-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css?${v.css}">
<script>document.documentElement.classList.add('js')</script>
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
<section class="hero" aria-labelledby="hero-h">
  <div class="say">
    <h1 id="hero-h">Guide me. I&nbsp;draw.</h1>
    <p class="lead">I’m Terrie, a tattoo artist in London, working in handwriting and fine line. Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together.</p>
    <p class="do"><a class="slip" href="#book">Book your tattoo</a> <a href="#tattoos">See the tattoos</a></p>
    <p class="next" data-next hidden></p>
  </div>
  <div class="her red" role="img" aria-label="Terrie, printed in black ink on red: big dark curls, a wide smile, chin on hand, and small red tattoos down one arm.">
    ${['skin', 'black'].map((i) => `<img src="img/print-${i}-900.webp" srcset="img/print-${i}-900.webp 900w, img/print-${i}-1600.webp 1600w" sizes="(min-width: 800px) 42vw, 90vw" width="${print.w}" height="${print.h}" alt="" fetchpriority="high">`).join('\n    ')}
  </div>
</section>

<section class="tattoos" id="tattoos" aria-labelledby="tattoos-h">
  <header>
    <h2 id="tattoos-h">Your tattoo, your story, your design</h2>
    <p>Words are tattooed the way they were written. From a picture, I find the few lines that are really them.</p>
  </header>
  <ul class="wall" id="wall" data-wall>${work.tattoos.map(tattoo).join('')}
  </ul>
  <p class="more"><button class="slip ink" type="button" data-more="wall" aria-expanded="false" aria-controls="wall">See all ${work.tattoos.length} tattoos</button></p>
</section>

<section class="how skin" id="how" aria-labelledby="how-h">
  <header>
    <h2 id="how-h">We draw it together</h2>
    <img src="img/hands-drawn.webp" width="812" height="360" alt="" loading="lazy" decoding="async">
  </header>
  <ol>
    <li><h3>Your story</h3><p>Email me your idea and where it comes from. On the day, bring the card, the note or the photo with you.</p></li>
    <li><h3>Our drawing</h3><p>I only draw next to you, on the day of the session, so you get what you want.</p></li>
    <li><h3>Your tattoo</h3><p>It shouldn’t be that painful. My clients say I’m one of the softest tattoo artists they’ve had. Black or colour, always vegan ink.</p></li>
    <li><h3>Afterwards</h3><p>I cover it with second skin and email you the aftercare. A touch-up one to three months later is included in the price.</p></li>
  </ol>
</section>

<section class="about" id="about" aria-labelledby="about-h">
  <div>
    <h2 id="about-h">About me</h2>
    <p>I was born in France and studied fashion, then interior design at art school in Paris. Friends kept asking me to draw tattoos for other artists to do. So I trained for three years and did them myself. Since then I’ve tattooed in Lebanon, Congo, Los Angeles and Paris.</p>
    <blockquote><p>It’s not just my design; it’s&nbsp;theirs,&nbsp;too.</p></blockquote>
    <h3>Clients you may know</h3>
    <p>${site.people.slice(0, -1).map(esc).join(', ')} and ${esc(site.people.at(-1))}.</p>
  </div>
  <ul>
    ${[['alexandra-burke', 'With Alexandra Burke', 'Terrie and Alexandra Burke laughing with their arms round each other.'], ['connor-ball', 'Tattooing Connor Ball', 'Terrie, in black gloves, tattooing Connor Ball’s forearm as he watches.'], ['the-vamps', 'With The Vamps', 'Terrie in the middle of a group of five, blowing a kiss and making a peace sign.'], ['podcast', 'On the Nearly Weds podcast', 'Terrie in headphones at a microphone.']].map(([id, cap, alt]) => `<li>${picture(id, '(min-width: 900px) 24vw, 46vw', alt)}<span>${cap}</span></li>`).join('\n    ')}
  </ul>
</section>

<div class="booking">
<section class="dates black" id="dates" aria-labelledby="dates-h">
  <h2 id="dates-h">Where I’ll be</h2>
  <ul class="stops" data-stops>${dates.stops.filter((s) => s.status !== 'soon').map(stop).join('')}
  </ul>
  <h3>Coming soon</h3>
  <ul class="soon">
    ${dates.stops.filter((s) => s.status === 'soon').map(soon).join('\n    ')}
  </ul>
  <p>${esc(dates.waitingList)}</p>
</section>

<section class="book" id="book" aria-labelledby="book-h">
  <h2 id="book-h">Book your tattoo</h2>
  <form action="mailto:${site.email}" method="post" enctype="text/plain" data-letter novalidate>
    <label class="for"><span>My tattoo is for</span> <input name="for" autocomplete="off" placeholder="my grandma" maxlength="40" required></label>
    <div class="slots">
      <label class="all">What you’d like, and the story behind it <textarea name="story" rows="3" required></textarea></label>
      <label>Where on you <input name="where" required placeholder="inner forearm"></label>
      <label>Width in cm <input name="size" inputmode="decimal" required placeholder="8"></label>
      <label>Which city <select name="place" required><option value="">Choose a city</option>${dates.stops.map((s) => `<option value="${esc(s.place)}">${esc(s.place)}${s.status === 'full' ? ', waiting list' : ''}</option>`).join('')}</select></label>
      <label>Date of birth <input name="born" type="date" autocomplete="bday" required></label>
      <label class="half">Your name <input name="name" autocomplete="name" required></label>
      <label class="half">Your email <input name="email" type="email" autocomplete="email" required></label>
    </div>
    <p class="oops" role="alert" data-oops hidden></p>
    <p class="go"><button class="slip" type="submit">Write my email</button> <span>Your email app opens with it ready. Attach your photos and press send.</span></p>
    <div class="sent" data-sent hidden tabindex="-1">
      <p><b>Your email is ready in your email app.</b> Attach your photos and press send.</p>
      <p>Nothing opened? <button type="button" data-copy>Copy the email</button> and send it to <a href="mailto:${site.email}">${site.email}</a>.</p>
    </div>
    <p class="small">I reply within 72 hours when bookings are open. Check your junk mail, please!</p>
  </form>
</section>
</div>

<section class="sketches" id="sketches" aria-labelledby="sketches-h">
  <div>
    <h2 id="sketches-h">Sketches</h2>
    <p>My own drawings, framed at A3 or printed on a bag. Pick one and I’ll email you the price.</p>
    ${picture('bags', '(min-width: 900px) 34vw, 100vw', 'Three cotton tote bags on a wooden floor, printed with red lips and a black lightning bolt, and the words “May the ART be with you.”')}
    <p><a href="${mail('Your tote bag', 'Hello Terrie,\n\nI’d like one of your bags. Could you tell me the price, please?\n\nMy name: \n')}">Ask about a bag</a></p>
  </div>
  <div>
    <ul class="rail" id="rail">${work.sketches.map(([id, name]) => `
      <li><a href="${mail(`Your ${name} sketch`, `Hello Terrie,\n\nI’d like your ${name} sketch. Could you tell me the price, please?\n\nA3 poster or bag: \nMy name: \n`)}"><img src="img/${id}.webp" width="${images[id].w}" height="${images[id].h}" alt="Sketch of ${esc(name)}" loading="lazy" decoding="async"><span>${esc(name)}</span></a></li>`).join('')}
    </ul>
    <p class="more"><button class="slip ink" type="button" data-more="rail" aria-expanded="false" aria-controls="rail">See all ${work.sketches.length} sketches</button></p>
  </div>
</section>
</main>

<footer class="black">
  <p class="may">${mark()}<span>May the ART be with you.</span></p>
  <p><a href="mailto:${site.email}">${site.email}</a><br><a href="${site.instagram}">${site.handle}</a></p>
  <p>Terrie Titouu Tattoo, London<br>Site by AlexWilder-Dev</p>
</footer>

<dialog class="look" aria-label="Tattoo" data-look>
  <img alt="" data-look-img>
  <p data-look-credit></p>
  <p class="move"><button type="button" class="slip" data-step="-1">Back</button> <button type="button" class="slip" data-step="1">Next</button> <button type="button" class="slip" data-shut>Close</button></p>
</dialog>

<script src="site.js?${v.js}" defer></script>
</body>
</html>
`
}
