const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const STATUS = { full: 'Fully booked, waiting list open', open: 'Booking open', dated: 'Dates set', soon: 'Coming soon' }
const ASK = { full: 'Join the list', open: 'Book', dated: 'Ask for a place', soon: 'Put my name down' }

export const page = ({ site, dates, work, images, champagne, lips, boxes, url, demo, v }) => {
  const title = 'Terrie Titouu Tattoo | Handwriting and fine line tattoos, London'
  const description = 'Tattoo artist in London, and on the road. Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together. Handwriting and fine line, in vegan ink.'
  const ogDescription = 'Bring a card, a note or a photo of someone you love, and we’ll draw your tattoo together.'
  const ogAlt = '“The champagne is on me.” in a grandmother’s handwriting, written on paper and tattooed on an arm.'

  const picture = (id, sizes, alt, extra = 'loading="lazy"') => {
    const i = images[id]
    const set = (ext) => i.widths.map((w) => `img/${id}-${w}.${ext} ${w}w`).join(', ')
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="img/${id}-${i.widths.at(-1)}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" decoding="async" ${extra}></picture>`
  }
  const ratio = (id) => +(images[id].w / images[id].h).toFixed(3)
  const plate = (p, sizes) => `
      <figure class="plate" data-ink="${p.id}" style="--r:${ratio(p.id)}"><div class="card sheet">
        <div class="frame">${picture(p.id, sizes, p.alt)}</div>
        <figcaption>${esc(p.from)}</figcaption>
      </div></figure>`
  const row = (set) => `
  <div class="row" style="--sum:${+set.reduce((n, p) => n + ratio(p.id), 0).toFixed(3)};--n:${set.length}"><div class="set">${set.map((p) => plate(p, `(min-width: 800px) ${Math.round(92 / set.length)}vw, 100vw`)).join('')}
  </div></div>`
  // one of Terrie's line drawings, on the page for its own sake
  const drawn = (id) => `<div class="drawn" data-drawn="${id}" style="--r:${+(boxes[id][2] / boxes[id][3]).toFixed(3)}" aria-hidden="true"><img src="img/ink-${id}.webp" alt="" loading="lazy" decoding="async"></div>`
  const mark = (cls = '') => `<svg class="mark ${cls}" viewBox="${lips.viewBox}" aria-hidden="true" focusable="false"><path class="lips" fill-rule="evenodd" d="${lips.lips}"/><path class="bolt" d="${lips.bolt}"/></svg>`
  const mail = (subject, body = '') => `mailto:${site.email}?subject=${encodeURIComponent(subject)}${body ? `&amp;body=${encodeURIComponent(body)}` : ''}`

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'TattooParlor',
    name: site.name,
    url,
    image: `${url}og.jpg`,
    email: site.email,
    description: ogDescription,
    address: { '@type': 'PostalAddress', addressLocality: 'London', addressCountry: 'GB' },
    founder: { '@type': 'Person', name: 'Terrie Karam' },
    sameAs: [site.instagram],
  }

  const stop = (s) => `
    <li class="pen" data-place="${esc(s.place)}" data-status="${s.status}"${s.from ? ` data-from="${s.from}"` : ''}${s.to ? ` data-to="${s.to}"` : ''}>
      <h3>${esc(s.place)}${s.country ? ` <small>${esc(s.country)}</small>` : ''}</h3>
      <p class="when">${esc(s.when)}</p>
      <p class="status">${STATUS[s.status]}</p>
      <a class="hand" href="#book" data-go="${esc(s.place)}">${ASK[s.status]}</a>
    </li>`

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
<meta name="theme-color" content="#faf7f2">
<link rel="icon" href="${url}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${url}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${url}apple-touch-icon.png">
<link rel="preload" href="fonts/Double-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/Pica-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="img/ink-champagne.webp" as="image" type="image/webp">
<link rel="stylesheet" href="site.css?${v.css}">
<script>(c=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;c.add('moves');try{if(!location.hash&&!sessionStorage.getItem('seen'))c.add('intro')}catch(e){}})(document.documentElement.classList)</script>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<a class="skip" href="#words">Skip to the tattoos</a>

<header class="top" id="top">
  <a class="name" href="#top">${mark()}<span>Terrie Titouu Tattoo</span></a>
  <nav aria-label="Main">
    <a class="wide" href="#words">Tattoos</a>
    <a class="wide" href="#approach">How I work</a>
    <a href="#dates">Dates</a>
    <a class="wide" href="#shop">Shop</a>
    <a class="solid" href="#book">Book</a>
  </nav>
</header>

<main>
<section class="hero" aria-labelledby="hero-h">
  <div class="arm">
    <div class="sheet"><div class="frame">${picture('champagne', '(min-width: 900px) 58vw, 100vw', '“The champagne is on me.” tattooed along a forearm. Under the arm is the note it was copied from, signed “Love from Grandma”.', 'fetchpriority="high"')}
      <div class="ink" aria-hidden="true"></div>
    </div></div>
  </div>
  <div class="say">
    <h1 id="hero-h">Her grandma’s handwriting.</h1>
    <p>I’m Terrie, a tattoo artist in London. Bring me a card, a note or a photo of someone you love. We’ll draw it together, and I’ll tattoo it in fine line.</p>
    <p class="go"><a class="solid" href="#book">Book your appointment</a> <a class="hand" href="#dates">See where I’ll be</a></p>
    <p class="next" data-next hidden></p>
  </div>
</section>

<section class="words" id="words" aria-labelledby="words-h">
  <header>
    <h2 id="words-h">In their own hand</h2>
    <p>People bring me a birthday card, a postcard, a scrap of paper. I tattoo the words the way they were written.</p>
  </header>
${work.words.map(row).join('')}
</section>

<section class="pictures" id="pictures" aria-labelledby="pictures-h">
  <div class="stage" data-stage="${work.pictures.stage.id}" style="--r:${ratio(work.pictures.stage.id)}">
    <div class="hold">
      <header>
        <h2 id="pictures-h">From a picture</h2>
        <p>A photo on your phone is enough. I find the few lines that are really them.</p>
        <p class="cap">${esc(work.pictures.stage.from)}</p>
      </header>
      <div class="sheet"><div class="frame">${picture('hug', '(min-width: 800px) 60vw, 100vw', work.pictures.stage.alt)}</div></div>
    </div>
  </div>
${work.pictures.rows.map(row).join('')}
  <div class="five">${work.pictures.small.map((p) => `
    <figure${p.wide ? ' class="wide-one"' : ''}><div class="frame">${picture(p.id, `(min-width: 800px) 25vw, ${p.wide ? 100 : 50}vw`, p.alt)}</div><figcaption>${esc(p.from)}</figcaption></figure>`).join('')}
  </div>
</section>

<section class="approach" id="approach" aria-labelledby="approach-h">
  <h2 id="approach-h">Guide me, <br>I draw.</h2>
  ${drawn('hands')}
  <div class="face" style="--face:${ratio('terrie')}"><div class="frame">${picture('terrie', '(min-width: 800px) 42vw, 100vw', 'Terrie, smiling, with dark curly hair and a black shirt, chin on hand. Small tattoos run down one forearm, including red lips with a black lightning bolt.')}</div></div>
  <div class="tell">
    <ol>
      <li class="pen"><h3>Your story</h3><p>Email me your idea and where it comes from. On the day, bring the card, the note or the photo with you.</p></li>
      <li class="pen"><h3>Our drawing</h3><p>I only draw next to you, on the day of the session, so you get what you want. You guide me, I draw.</p></li>
      <li class="pen"><h3>Your tattoo</h3><p>It shouldn’t be that painful. My clients say I’m one of the softest tattoo artists they’ve had. Black or colour, always vegan ink.</p></li>
      <li class="pen"><h3>Afterwards</h3><p>I cover it with second skin and email you the aftercare. A touch-up one to three months later is included in the price.</p></li>
    </ol>
    <blockquote><p>It’s not just my design; it’s theirs, too.</p></blockquote>
    <p class="bio">I was born in France and studied fashion, then interior design at art school in Paris. Friends kept asking me to draw tattoos for other artists to do. So I trained for three years and did them myself. Since then I’ve tattooed in Lebanon, Congo, Los Angeles and Paris.</p>
  </div>
</section>

<section class="people" aria-labelledby="people-h">
  <h2 id="people-h">Arms you might know</h2>
  <p class="names">${site.people.map((n) => `<span>${esc(n)}</span>`).join(' ')}</p>
  <div class="strip" tabindex="0" role="group" aria-label="Photographs of Terrie at work and with clients">
    <figure><div class="frame">${picture('alexandra-burke', '(min-width: 800px) 25vw, 60vw', 'Terrie and Alexandra Burke laughing with their arms round each other.')}</div><figcaption>With Alexandra Burke</figcaption></figure>
    <figure><div class="frame">${picture('the-vamps', '(min-width: 800px) 25vw, 60vw', 'Terrie in the middle of a group of five backstage, blowing a kiss and making a peace sign.')}</div><figcaption>Backstage with The Vamps</figcaption></figure>
    <figure><div class="frame">${picture('connor-ball', '(min-width: 800px) 25vw, 60vw', 'Terrie, in black gloves, tattooing Connor Ball’s forearm as he watches.')}</div><figcaption>Tattooing Connor Ball</figcaption></figure>
    <figure><div class="frame">${picture('podcast', '(min-width: 800px) 25vw, 60vw', 'Terrie in headphones at a microphone.')}</div><figcaption>On the Nearly Weds podcast</figcaption></figure>
  </div>
</section>

<section class="dates" id="dates" aria-labelledby="dates-h">
  <header>
    <h2 id="dates-h">Where I’ll be</h2>
    <p>Mostly London, often somewhere else. ${esc(dates.waitingList)}</p>
  </header>
  <ul data-stops>${dates.stops.map(stop).join('')}
  </ul>
</section>

<section class="book" id="book" aria-labelledby="book-h">
  <header>
    <h2 id="book-h">Write to me</h2>
    <p>Fill in the gaps and it becomes an email to me. I reply within 72 hours when bookings are open. Check your junk mail, please!</p>
  </header>
  <form class="letter sheet" action="mailto:${site.email}" method="post" enctype="text/plain" data-letter novalidate>
    ${drawn('lily')}
    <p>Hello Terrie,</p>
    <p><label>My name is <span class="nb"><input name="name" autocomplete="name" required style="--n:22">,</span></label> <label>I was born on <input name="born" type="date" autocomplete="bday" required></label> <label>and my email is <span class="nb"><input name="email" type="email" autocomplete="email" required style="--n:26">.</span></label></p>
    <p><label>I’d like you to tattoo me in <select name="place" required>${dates.stops.map((s) => `<option data-place="${esc(s.place)}">${esc(s.place)}</option>`).join('')}</select>.</label></p>
    <p><label class="block">This is what I’d like, and the story behind it: <textarea name="story" rows="4" required></textarea></label></p>
    <p><label>I’d like it on my <span class="nb"><input name="where" required style="--n:20" placeholder="inner forearm">,</span></label> <label>about <input name="size" inputmode="decimal" required style="--n:4" placeholder="8"> cm wide.</label></p>
    <p><label class="block">One more thing (if there is one): <textarea name="more" rows="2"></textarea></label></p>
    <p>See you soon,<br><output data-sign>&nbsp;</output></p>
    <p class="oops" role="alert" data-oops hidden></p>
    <p class="go"><button class="solid" type="submit">Turn it into an email</button></p>
    <p class="fine">Your email app opens with the letter written. Attach photos of the card, the note or the picture, then press send.</p>
    <div class="sent pen" data-sent hidden tabindex="-1">
      <p><b>Your letter is ready in your email app.</b> Attach your photos and press send.</p>
      <p>Nothing opened? <button type="button" data-copy>Copy the letter</button> and send it to <a href="mailto:${site.email}">${site.email}</a>.</p>
    </div>
  </form>
</section>

<section class="shop" id="shop" aria-labelledby="shop-h">
  <header>
    <h2 id="shop-h">Or hang it up</h2>
    <p>My sketches, framed at A3 or printed on a bag. Pick one and I’ll email you the price.</p>
  </header>
  <ul class="wall">${work.sketches.map(([id, name]) => `
    <li><a href="${mail(`Your ${name} sketch`, `Hello Terrie,\n\nI’d like your ${name} sketch. Could you tell me the price, please?\n\nA3 poster or bag: \nMy name: \n`)}"><img src="img/${id}.webp" width="${images[id].w}" height="${images[id].h}" alt="Sketch of ${esc(name)}" loading="lazy" decoding="async"><span>${esc(name)}</span></a></li>`).join('')}
  </ul>
  <div class="bags"><div class="frame">${picture('bags', '(min-width: 800px) 33vw, 100vw', 'Three cotton tote bags on a wooden floor, printed with red lips and a black lightning bolt, and the words “May the ART be with you.”')}</div><p>And the bags. <a href="${mail('Your tote bag', 'Hello Terrie,\n\nI’d like one of your bags. Could you tell me the price, please?\n\nMy name: \n')}">Ask about a bag</a></p></div>
</section>
</main>

<footer class="end">
  <div class="row last" style="--sum:${ratio('seeyou')};--n:1"><div class="set">${plate({ id: 'seeyou', from: 'Her dad’s handwriting, from a postcard', alt: '“See you soon.” tattooed on a forearm, with the postcard from her dad that it was copied from held above it.' }, '(min-width: 800px) 60vw, 100vw')}
  <div class="sign">
    ${mark('big')}
    <p class="may">May the ART be with you.</p>
    <p><a href="#book">Book your appointment</a><br><a href="mailto:${site.email}">${site.email}</a><br><a href="${site.instagram}">${site.handle}</a></p>
    <p class="fine">Terrie Titouu Tattoo, London<br>Site by AlexWilder-Dev</p>
  </div>
  </div></div>
</footer>

<script>window.INK = 'ink.json?${v.ink}'; window.LINE = ${JSON.stringify(champagne)}</script>
<script src="site.js?${v.js}" defer></script>
</body>
</html>
`
}
