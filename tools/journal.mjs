// Builds Stan's Journal (npm run journal; npm run upload runs it too).
// content/journal/*.md  ->  site/journal/<slug>/index.html, site/journal/index.html, site/journal/feed.xml, site/sitemap.xml
// Everything is plain static HTML. Drafts (draft: true) are left out of all four.
// The build stops with a list of problems if a photo, link or piece of metadata is missing. See docs/journal.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AUTHOR, FILMS, ID, NAME, SITE, YOUTUBE, card, crumbs, esc, footer, isoDate, longDate, page, person, picture } from './journal-template.mjs';

const root = join(import.meta.dirname, '..');
const src = join(root, 'content/journal'), site = join(root, 'site'), out = join(site, 'journal');
// Pages that are not articles, for the sitemap: bump the date when one of them changes.
const STATIC = [['/', '2026-12-29'], ['/pack-the-van/', '2026-12-29'], ['/privacy/', '2026-12-29']];
const INTRO = 'Notes from owning a 1993 Volkswagen T4 campervan with its original Fischer Wohnmobile Piccolo conversion: what broke, what got fixed and what it looked like before and after.';

const media = JSON.parse(readFileSync(join(src, 'media.json'), 'utf8'));
const filmSizes = JSON.parse(readFileSync(join(site, 'data/media.js'), 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, ''));
const problems = [];
const need = (ok, msg) => { if (!ok) problems.push(msg); };

// ---------- reading ----------
function read(file) {
  const raw = readFileSync(join(src, file), 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) { problems.push(`${file}: no front matter`); return null; }
  const a = { file };
  for (const line of m[1].split('\n')) { const i = line.indexOf(':'); if (i > 0) a[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  a.draft = a.draft === 'true';
  a.related = (a.related || '').split(',').map((s) => s.trim()).filter(Boolean);
  a.order = Number(a.order || 0);
  a.updated ||= a.date;
  a.author ||= AUTHOR;
  a.body = m[2];
  for (const k of ['title', 'seoTitle', 'description', 'slug', 'date', 'image', 'imageAlt', 'category']) need(a[k], `${file}: "${k}" is missing`);
  need(/^[a-z0-9-]+$/.test(a.slug || ''), `${file}: slug must be lowercase letters, digits and dashes`);
  need(/^\d{4}-\d\d-\d\d$/.test(a.date || '') && /^\d{4}-\d\d-\d\d$/.test(a.updated), `${file}: dates must be YYYY-MM-DD`);
  need(!a.video || FILMS[a.video], `${file}: video "${a.video}" is not in FILMS (tools/journal-template.mjs)`);
  if ((a.description || '').length > 165) problems.push(`${file}: description is ${a.description.length} characters, keep it under 165 so Google shows all of it`);
  return a;
}

// ---------- Markdown, the small part of it the journal uses ----------
function inline(s, a) {
  return esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
      if (href.startsWith('/')) { a.links.push(href); return `<a href="${href}">${text}</a>`; }
      return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
function photo(a, name) {
  need(media[name], `${a.file}: photo "${name}" is not in content/journal/media.json (add it to images.json, run npm run journal-media)`);
  if (media[name]) for (const w of media[name].widths) for (const e of ['avif', 'webp']) need(existsSync(join(site, 'media/journal', `${name}-${w}.${e}`)), `${a.file}: file missing for photo "${name}" (${w}.${e})`);
  return media[name] || { w: 16, h: 9, widths: [720] };
}
// `--r` is the photo's width over height: on desktop a row of photographs shares it out so they stand equally tall.
function figure(a, { name, alt, caption }, { inRow = false, pad = '      ' } = {}) {
  const m = photo(a, name);
  need(alt, `${a.file}: photo "${name}" has no alt text`);
  a.photos.push({ name, alt, caption, m });
  const tall = m.h > m.w;
  const sizes = inRow ? '(min-width: 1100px) 42vw, (min-width: 620px) 540px, 100vw' : tall ? '(min-width: 620px) 540px, 100vw' : '(min-width: 1240px) 1120px, 100vw';
  return `${pad}<figure class="j-fig${tall ? ' is-tall' : ''} j-reveal" style="--r: ${(m.w / m.h).toFixed(4)}">
${pad}  ${picture(name, m, alt, { sizes })}
${pad}</figure>`;
}
// Captions (caption: in the Markdown) are kept in the source but not shown under the photos; pairs show only Before / After.
// Photographs that follow one another become a gallery on desktop: rows of up to three, as even as they go.
// On a phone the wrappers step aside and the photographs stack in the text column as before.
function run(a, figs) {
  if (figs.length === 1) return figure(a, figs[0]);
  const n = Math.ceil(figs.length / 3), rows = [];
  for (let i = 0, at = 0; i < n; i++) { const k = Math.floor(figs.length / n) + (i < figs.length % n ? 1 : 0); rows.push(figs.slice(at, at += k)); }
  return `      <div class="j-run">
${rows.map((r) => `        <div class="j-run-row" style="--sum: ${r.reduce((s, f) => s + photo(a, f.name).w / photo(a, f.name).h, 0).toFixed(4)}; --n: ${r.length}">
${r.map((f) => figure(a, f, { inRow: true, pad: '          ' })).join('\n')}
        </div>`).join('\n')}
      </div>`;
}
function pair(a, lines) {
  const sides = lines.map((l) => { const i = l.indexOf(':'); const [name, alt, caption] = l.slice(i + 1).split('|').map((s) => s.trim()); return { tag: l.slice(0, i).trim(), name, alt, caption, m: photo(a, name) }; });
  need(sides.length === 2, `${a.file}: a ::pair needs a "before:" and an "after:" line`);
  const tall = sides.every((s) => s.m.h > s.m.w);
  return `      <div class="j-pair${tall ? ' is-tall' : ''} j-reveal">
${sides.map((s) => { need(s.alt, `${a.file}: photo "${s.name}" has no alt text`); a.photos.push(s); return `        <figure>
          ${picture(s.name, s.m, s.alt, { sizes: '(min-width: 760px) 50vw, 100vw' })}
          <figcaption class="label"><span class="j-tag">${s.tag === 'before' ? 'Before' : 'After'}</span></figcaption>
        </figure>`; }).join('\n')}
      </div>`;
}
function render(a) {
  a.links = []; a.photos = [];
  let first = true;
  const out = [], figs = [];
  const flush = () => { if (figs.length) out.push(run(a, figs.splice(0))); };
  for (const block of a.body.trim().split(/\n{2,}/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines[0].startsWith('::figure')) {
      const get = (k) => (lines.find((l) => l.startsWith(k + ':')) || '').slice(k.length + 1).trim();
      figs.push({ name: lines[0].slice(8).trim(), alt: get('alt'), caption: get('caption') });
      continue;
    }
    flush();
    if (lines[0] === '::pair') out.push(pair(a, lines.slice(1)));
    else if (lines[0].startsWith('## ')) out.push(`      <h2>${inline(lines[0].slice(3), a)}</h2>`);
    else if (lines.every((l) => l.startsWith('- '))) out.push(`      <ul>\n${lines.map((l) => `        <li>${inline(l.slice(2), a)}</li>`).join('\n')}\n      </ul>`);
    // The first paragraph is the lede: it sits beside the title on the opening screen, not in the body.
    else if (first) { first = false; a.lede = inline(lines.join(' '), a); }
    else out.push(`      <p>${inline(lines.join(' '), a)}</p>`);
  }
  flush();
  return out.join('\n');
}

// ---------- pages ----------
const og = (a) => { const p = a.ogImage || `/media/journal/og/${a.slug}.jpg`; need(existsSync(join(site, p)), `${a.file}: share image ${p} is missing (run npm run journal-media)`); return p; };
const imageObject = (p) => ({ '@type': 'ImageObject', url: `${SITE}/media/journal/${p.name}-${p.m.widths.at(-1)}.webp`, width: p.m.w, height: p.m.h, caption: p.alt });

// Three films under every article: the article's own first, then the next two in the list, so the set changes from page to page.
function films(a) {
  const ids = Object.keys(FILMS), at = Math.max(0, ids.indexOf(a.video));
  const pick = [0, 1, 2].map((i) => ids[(at + i) % ids.length]);
  return `<div class="j-films j-reveal">
        <h2 class="j-end-title label">Videos from our adventures</h2>
        <ul class="j-films-list">
${pick.map((id) => { const f = FILMS[id], m = filmSizes[`films/${id}`]; const w = m.widths[0], h = Math.round((w * m.h) / m.w), v = m.v ? `?v=${m.v}` : ''; return `          <li><a class="j-film" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" data-out="youtube">
            <picture class="j-film-cover">
              <source type="image/avif" srcset="/media/films/${id}-${w}.avif${v}">
              <img src="/media/films/${id}-${w}.webp${v}" width="${w}" height="${h}" alt="${esc(f.alt)}" loading="lazy" decoding="async">
            </picture>
            <span class="j-film-text"><span class="j-film-title">${esc(f.title)}</span><span class="j-film-cta">Watch on YouTube<span class="sr"> (opens in a new tab)</span></span></span>
          </a></li>`; }).join('\n')}
        </ul>
      </div>`;
}
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function articlePage(a, all) {
  const body = render(a);
  const hero = photo(a, a.image);
  const path = `/journal/${a.slug}/`;
  const related = a.related.map((s) => { const r = all.find((x) => x.slug === s); need(r, `${a.file}: related article "${s}" does not exist or is a draft`); return r; }).filter(Boolean);
  const count = a.photos.length + 1;
  need(a.lede, `${a.file}: the article needs an opening paragraph`);
  // Keep reading: the related entries first, then every other entry, three in view and arrows for the rest.
  const more = [...related, ...all.filter((x) => x.slug !== a.slug && !related.includes(x))];
  const main = `    <article class="j-article">
      <section class="j-top${hero.h > hero.w ? ' is-tall' : ''}" aria-labelledby="title" data-opening>
        <header class="j-head">
          <a class="j-back" href="/journal/" aria-label="Back to the journal">${ARROW('M19 12H5.5M11 6l-6 6 6 6')}<span>Back</span></a>
          <nav class="j-crumbs label" aria-label="Breadcrumb"><a href="/">Stanley Van Adventures</a><span aria-hidden="true"> / </span><a href="/journal/">Journal</a><span aria-hidden="true"> / </span><span>${esc(a.category)}</span></nav>
          <h1 id="title" class="j-title">${esc(a.title)}</h1>
          <p class="j-meta label"><time datetime="${a.date}">${longDate(a.date)}</time><span aria-hidden="true"> · </span>${esc(a.author)}<span aria-hidden="true"> · </span>${count} photographs</p>
          <p class="j-lede">${a.lede}</p>
        </header>
        <figure class="j-hero">
          ${picture(a.image, hero, a.imageAlt, { sizes: '(min-width: 900px) 56vw, 100vw', eager: true })}
        </figure>
        <a class="scroll-cue" href="#story"><span class="sr">Scroll to the story</span><span class="scroll-line" aria-hidden="true"></span></a>
      </section>
      <div class="j-body" id="story">
${body}${a.updated !== a.date ? `
      <p class="j-updated label">Updated <time datetime="${a.updated}">${longDate(a.updated)}</time></p>` : ''}
      </div>
    </article>

    <section class="j-end tone-charcoal" aria-label="More from Stan">
      <div class="j-end-inner">
      ${films(a)}
      <div class="j-more-reading j-reveal" data-carousel>
        <div class="j-end-head">
          <h2 class="j-end-title label">Keep reading</h2>
          <a class="j-all" href="/journal/">All journal entries</a>
          <div class="j-arrows">
            <button type="button" class="j-arrow" data-prev aria-label="Earlier entries">${ARROW('M14.5 5.5 8 12l6.5 6.5')}</button>
            <button type="button" class="j-arrow" data-next aria-label="More entries">${ARROW('M9.5 5.5 16 12l-6.5 6.5')}</button>
          </div>
        </div>
        <div class="j-track" data-track tabindex="0" role="group" aria-label="Journal entries">
        ${more.map((r) => card(r, photo(r, r.image), { sizes: '(min-width: 701px) 30vw, 46vw', level: 'h3', text: false, reveal: false })).join('\n        ')}
        </div>
      </div>
      </div>
      ${footer()}
    </section>`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    {
      '@type': 'BlogPosting', '@id': `${SITE}${path}#article`, headline: a.title, description: a.description, inLanguage: 'en',
      datePublished: isoDate(a.date), dateModified: isoDate(a.updated), url: SITE + path, mainEntityOfPage: SITE + path,
      author: person(), publisher: { '@id': ID.person }, isPartOf: { '@id': ID.blog }, articleSection: a.category,
      image: [imageObject({ name: a.image, m: hero, alt: a.imageAlt }), ...a.photos.filter((p, i, ps) => p.name !== a.image && ps.findIndex((q) => q.name === p.name) === i).map(imageObject)],
    },
    crumbs([['Stanley Van Adventures', '/'], [NAME, '/journal/'], [a.title, path]]),
  ] };
  const extraHead = `
  <meta property="article:published_time" content="${isoDate(a.date)}">
  <meta property="article:modified_time" content="${isoDate(a.updated)}">
  <meta property="article:author" content="${AUTHOR}">
  <meta property="article:section" content="${esc(a.category)}">`;
  return page({ title: `${a.seoTitle} · Stanley Van Adventures`, description: a.description, path, ogImage: og(a), ogAlt: a.imageAlt, ogType: 'article', preload: { name: a.image, m: hero, sizes: '(min-width: 900px) 56vw, 100vw' }, jsonld, extraHead, main, ownFooter: true, skip: '#story' });
}

// The index is three screens, like the main page: an opening photograph, the entries, a closing photograph.
const OPENING = { name: 'vw-t4-campervan-pop-top-raised', alt: 'The turquoise VW T4 campervan on a meadow with its pop-top roof raised and the tailgate open, autumn trees behind.' };
const CLOSING = { name: 'vw-t4-campervan-under-snow', alt: 'The turquoise VW T4 campervan parked in town under a thick layer of snow.' };
function indexPage(all) {
  const first = all[0];
  const open = photo({ file: 'index' }, OPENING.name), close = photo({ file: 'index' }, CLOSING.name);
  const main = `    <section class="opening j-opening" aria-labelledby="title" data-opening>
      <div class="opening-media">
        ${picture(OPENING.name, open, OPENING.alt, { sizes: '100vw', eager: true })}
      </div>
      <div class="opening-text">
        <p class="j-crumbs label"><a href="/">Stanley Van Adventures</a><span aria-hidden="true"> / </span><span>Journal</span></p>
        <h1 id="title" class="opening-title"><span class="line">Stan's</span> <span class="line">Journal</span></h1>
        <p class="opening-line">Keeping a 1993&nbsp;Volkswagen&nbsp;T4 campervan on the road, one repair at a time.</p>
      </div>
      <a class="scroll-cue" href="#entries"><span class="sr">Scroll to the entries</span><span class="scroll-line" aria-hidden="true"></span></a>
    </section>

    <section class="j-entries tone-light" id="entries" aria-labelledby="entries-title">
      <div class="grid section-head">
        <h2 id="entries-title" class="section-title reveal">Entries</h2>
        <p class="section-note reveal">${esc(INTRO)}</p>
      </div>
      <div class="j-list">
      ${all.map((a) => card(a, photo(a, a.image), { sizes: '(min-width: 1025px) 25vw, (min-width: 701px) 33vw, 50vw', level: 'h3', text: false })).join('\n      ')}
      <div class="j-more j-reveal">
        <p>More entries are on the way. The films these repairs make possible are on <a href="${YOUTUBE}" target="_blank" rel="noopener" data-out="youtube">YouTube<span class="sr"> (opens in a new tab)</span></a>, and new entries also arrive by <a href="/journal/feed.xml">RSS</a>.</p>
      </div>
      </div>
    </section>

    <section class="closing j-closing" aria-labelledby="closing-title">
      <div class="closing-media">
        ${picture(CLOSING.name, close, CLOSING.alt, { sizes: '100vw' })}
      </div>
      <div class="closing-text">
        <h2 id="closing-title" class="closing-title reveal">He waits for spring like the rest of us.</h2>
        <div class="closing-actions reveal">
          <a class="btn-primary" href="${YOUTUBE}" target="_blank" rel="noopener" data-out="youtube">Watch the films on YouTube<span class="sr"> (opens in a new tab)</span></a>
          <a class="btn-quiet" href="/">Back to the main page</a>
        </div>
      </div>
      ${footer()}
    </section>`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    {
      '@type': 'Blog', '@id': ID.blog, name: NAME, description: INTRO, url: `${SITE}/journal/`, inLanguage: 'en',
      author: person(), isPartOf: { '@id': ID.site }, about: { '@id': ID.series },
      blogPost: all.map((a) => ({ '@type': 'BlogPosting', '@id': `${SITE}/journal/${a.slug}/#article`, headline: a.title, url: `${SITE}/journal/${a.slug}/`, datePublished: isoDate(a.date), image: `${SITE}${og(a)}` })),
    },
    crumbs([['Stanley Van Adventures', '/'], [NAME, '/journal/']]),
  ] };
  return page({ title: `${NAME}: Repairs and Life With a 1993 VW T4 Campervan · Stanley Van Adventures`, description: INTRO, path: '/journal/', ogImage: og(first), ogAlt: first.imageAlt, preload: { name: OPENING.name, m: open, sizes: '100vw' }, jsonld, main, ownFooter: true, skip: '#entries' });
}

const rfc822 = (d) => new Date(isoDate(d)).toUTCString();
const feed = (all) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(NAME)} · Stanley Van Adventures</title>
    <link>${SITE}/journal/</link>
    <atom:link href="${SITE}/journal/feed.xml" rel="self" type="application/rss+xml"/>
    <description>${esc(INTRO)}</description>
    <language>en</language>
    <lastBuildDate>${rfc822(all.map((a) => a.updated).sort().at(-1))}</lastBuildDate>
${all.map((a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${SITE}/journal/${a.slug}/</link>
      <guid isPermaLink="true">${SITE}/journal/${a.slug}/</guid>
      <pubDate>${rfc822(a.date)}</pubDate>
      <description>${esc(a.description)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`;

const sitemap = (all) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[...STATIC.map(([loc, lastmod]) => ({ loc, lastmod, images: [] })),
  { loc: '/journal/', lastmod: all.map((a) => a.updated).sort().at(-1), images: [] },
  ...all.map((a) => ({ loc: `/journal/${a.slug}/`, lastmod: a.updated, images: [...new Set([a.image, ...a.photos.map((p) => p.name)])] })),
].map((u) => `  <url>
    <loc>${SITE}${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>${u.images.map((n) => `
    <image:image><image:loc>${SITE}/media/journal/${n}-${media[n].widths.at(-1)}.webp</image:loc></image:image>`).join('')}
  </url>`).join('\n')}
</urlset>
`;

// ---------- build ----------
const every = readdirSync(src).filter((f) => f.endsWith('.md')).map(read).filter(Boolean);
const drafts = every.filter((a) => a.draft);
const all = every.filter((a) => !a.draft).sort((x, y) => y.date.localeCompare(x.date) || x.order - y.order);
for (const a of all) need(all.filter((x) => x.slug === a.slug).length === 1, `${a.file}: slug "${a.slug}" is used twice`);
need(all.length, 'No published articles');

const pages = all.map((a) => [a, articlePage(a, all)]);
const live = new Set(['/', '/privacy/', '/journal/', '/journal/feed.xml', ...all.map((a) => `/journal/${a.slug}/`)]);
for (const a of all) for (const l of a.links) need(live.has(l.split('#')[0]), `${a.file}: link to ${l} goes nowhere (missing or draft)`);
const index = all.length ? indexPage(all) : '';

if (problems.length) { console.error(`Journal not built. ${problems.length} problem(s):\n- ${[...new Set(problems)].join('\n- ')}`); process.exit(1); }

// only what this script made is replaced: the article folders, the index and the feed
if (existsSync(out)) for (const f of readdirSync(out)) if (statSync(join(out, f)).isDirectory()) rmSync(join(out, f), { recursive: true });
for (const [a, html] of pages) { mkdirSync(join(out, a.slug), { recursive: true }); writeFileSync(join(out, a.slug, 'index.html'), html); }
writeFileSync(join(out, 'index.html'), index);
writeFileSync(join(out, 'feed.xml'), feed(all));
writeFileSync(join(site, 'sitemap.xml'), sitemap(all));
console.log(`Journal: ${all.length} published${drafts.length ? `, ${drafts.length} draft (${drafts.map((a) => a.slug).join(', ')})` : ''}. Sitemap and feed updated.`);
