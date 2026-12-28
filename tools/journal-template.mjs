// The one template behind every journal page: head, top bar, footer, pictures and structured data.
// tools/journal.mjs fills it from content/journal/*.md.

export const SITE = 'https://stanleyvanadventures.com';
export const NAME = "Stan's Journal";
export const AUTHOR = 'Cristian Gabriel';
export const YOUTUBE = 'https://www.youtube.com/@stanley_van_adventures';
// The same ids as in the JSON-LD of site/index.html, so every page points at one site, one person, one series.
export const ID = { site: `${SITE}/#website`, person: `${SITE}/#cristian`, series: `${SITE}/#series`, blog: `${SITE}/journal/#blog` };

// Films an article can point to (`video:` in its front matter). Titles as published; covers are in site/media/films.
export const FILMS = {
  MDwFxk2AR1I: { title: '1993 VW T4 Foggy Lake Camping', alt: 'The van parked in a misty autumn forest beside a lake.' },
  LjLJCSKy_eI: { title: "Forest Camping in Some of Europe's Oldest Mountains", alt: 'The van among trees in the mountains.' },
  'Ppk-g0KiSME': { title: 'Moments with Our VW T4: Silent Camping Montage', alt: 'Four frames from the film: the van under spring oaks at sunset, hot water poured into an enamel mug, the van glowing in the rain at night.' },
  g_LZWd7obWw: { title: 'VW T4 Campervan Winter Escape: Snow, Silence & Getting Stuck', alt: 'The van in a snowy landscape.' },
  'JTU-soBqmpM': { title: '1993 VW T4 River Camping Alone', alt: 'The van parked by a river in early spring.' },
};

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };
export const isoDate = (d) => `${d}T09:00:00+02:00`;
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

// <picture> with AVIF first and WebP behind it. `m` is the photo's entry in content/journal/media.json.
export function picture(name, m, alt, { sizes, eager = false, cls = '' } = {}) {
  const set = (ext) => m.widths.map((w) => `/media/journal/${name}-${w}.${ext} ${w}w`).join(', ');
  const big = m.widths.at(-1);
  return `<picture${cls ? ` class="${cls}"` : ''}>
          <source type="image/avif" srcset="${set('avif')}" sizes="${sizes}">
          <img src="/media/journal/${name}-${big}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">
        </picture>`;
}

const ICONS = `<a href="${YOUTUBE}" target="_blank" rel="noopener" data-out="youtube" data-tip="YouTube" aria-label="YouTube (opens in a new tab)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" class="fill"/></svg></a>
      <a href="https://www.instagram.com/stanthevancamper/" target="_blank" rel="noopener" data-out="instagram" data-tip="Instagram" aria-label="Instagram (opens in a new tab)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="0.9" class="fill"/></svg></a>
      <a href="mailto:contact@stanleyvanadventures.com" data-out="email" data-tip="contact@stanleyvanadventures.com" aria-label="Email contact@stanleyvanadventures.com"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg></a>`;

export const footer = () => `<footer class="credits-roll">
    <p>Films, photographs and words by <a class="credits-name" href="https://cristiangabriel.dev/" target="_blank" rel="noopener">${AUTHOR}<span class="sr"> (opens in a new tab)</span></a>.</p>
    <ul class="credits-links">
      <li><a href="/">Home</a></li>
      <li><a href="/journal/">Journal</a></li>
      <li><a href="${YOUTUBE}" target="_blank" rel="noopener" data-out="youtube">YouTube<span class="sr"> (opens in a new tab)</span></a></li>
      <li><a href="https://www.instagram.com/stanthevancamper/" target="_blank" rel="noopener" data-out="instagram">Instagram<span class="sr"> (opens in a new tab)</span></a></li>
      <li><a href="/journal/feed.xml">RSS</a></li>
      <li><a href="/privacy/">Privacy</a></li>
    </ul>
    <p class="credits-small">&copy; 2026 Stanley Van Adventures</p>
  </footer>`;

// One whole page. `preload` is the opening photograph: { name, m, sizes }. `ownFooter`: the page's last
// section carries the footer itself (the index, like the main page's closing screen).
export function page({ title, description, path, ogImage, ogAlt, ogType = 'website', preload, jsonld, extraHead = '', main, ownFooter = false, skip = '#content' }) {
  const url = SITE + path;
  const pre = preload ? `
  <link rel="preload" as="image" type="image/avif" imagesrcset="${preload.m.widths.map((w) => `/media/journal/${preload.name}-${w}.avif ${w}w`).join(', ')}" imagesizes="${preload.sizes}" fetchpriority="high">` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta name="theme-color" content="#18221D">
  <meta name="author" content="${AUTHOR}">

  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Stanley Van Adventures">
  <meta property="og:locale" content="en_GB">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(ogAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE}${ogImage}">
  <meta name="twitter:image:alt" content="${esc(ogAlt)}">${extraHead}

  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" type="image/png" href="/icon-192.png" sizes="192x192">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="alternate" type="application/rss+xml" title="${esc(NAME)} · Stanley Van Adventures" href="/journal/feed.xml">
  <link rel="preload" href="/fonts/Archivo-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/SourceSerif4-normal-latin.woff2" as="font" type="font/woff2" crossorigin>${pre}
  <link rel="stylesheet" href="/css/stanley.css">
  <link rel="stylesheet" href="/css/journal.css">
  <script>document.documentElement.classList.add("js");</script>

  ${ld(jsonld)}
</head>
<body class="journal">
  <a class="skip" href="${skip}">Skip to the text</a>

  <header class="topbar" data-topbar>
    <a class="topbar-home" href="/">
      <span class="topbar-name">Stanley Van Adventures</span>
      <span class="topbar-hint">Back to the films</span>
    </a>
    <nav class="topbar-links" aria-label="Elsewhere">
      ${ICONS}
    </nav>
  </header>

  <main id="content">
${main}
  </main>
${ownFooter ? '' : `
  ${footer()}
`}
  <!-- Back to top: appears once the first screen is behind you -->
  <button class="to-top" type="button" data-to-top aria-label="Back to top" tabindex="-1" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 18.5V5.5M6 11.5l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </button>
  <script src="/js/journal.js" defer></script>
  <script src="/js/hit.js" defer></script>
</body>
</html>
`;
}

// A card for the index and for "Keep reading".
export function card(a, m, { sizes, level = 'h2', eager = false, text = true, reveal = true }) {
  return `<article class="j-card${reveal ? ' j-reveal' : ''}">
        <a class="j-card-link" href="/journal/${a.slug}/">
          <span class="j-card-media">${picture(a.image, m, a.imageAlt, { sizes, eager })}</span>
          <span class="j-card-kicker label">${esc(a.category)}</span>
          <${level} class="j-card-title">${esc(a.title)}</${level}>
${text ? `          <span class="j-card-text">${esc(a.description)}</span>
` : ''}        </a>
      </article>`;
}

export const person = () => ({ '@type': 'Person', '@id': ID.person, name: AUTHOR, url: 'https://cristiangabriel.dev/' });
export const crumbs = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
});
