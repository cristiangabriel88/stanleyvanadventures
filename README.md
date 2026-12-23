# stanleyvanadventures.com

The official site of the Stanley Van Adventures YouTube channel. Plain HTML, CSS and JS with
no build step, hosted on Netlify (free plan), plus two tiny functions for private,
cookieless visit statistics.

```
site/                    everything that is served (Netlify's publish folder)
  index.html             the page: text, hero, dialogs, SEO, JSON-LD
  404.html               "This road doesn't go anywhere." (served for any missing page)
  privacy/               privacy page (GDPR)
  stats/                 the private statistics page (passphrase)
  css/ js/ fonts/        stanley.css, stanley.js (the page), hit.js (the statistics beacon)
  data/collection.js     THE CONFIG: films, stills, grades, sounds, kit (edit this)
  data/media.js          generated: image sizes, colours, waveform peaks (do not edit)
  media/                 generated: optimised AVIF/WebP, hero loop, og.jpg
  favicon.ico, icon-*.png, apple-touch-icon.png, site.webmanifest
  robots.txt, sitemap.xml, .well-known/security.txt, gone.txt
netlify/functions/       hit.mts (receives visits), stats.mts (serves the totals)
netlify/lib/shape.mts    shared cleaning and adding up
netlify.toml             redirects, bot-probe blocking, security and cache headers
content/journal/         journal articles (Markdown) and the photo list
tools/journal*.mjs       build the journal pages, feed, sitemap and photos (docs/journal.md)
tools/upload.mjs         makes the folder to drag into Netlify
tools/icons.mjs          channel avatar -> favicon set (needs ffmpeg)
src-assets/avatar.jpg    the YouTube channel avatar, 900 px master for the icons
```

## Deploying (by hand, on purpose)

Every production deploy costs credits on the free plan, so deploys are manual:

1. `npm install` (once)
2. `npm run upload`
3. Drag the `netlify-upload` folder onto the project's **Deploys** page in Netlify.
   (Dragging `site/` alone would leave the statistics functions out.)

Batch your changes: one upload per session of edits.

### First-time setup in Netlify

- **Domain:** add `stanleyvanadventures.com` and `www.stanleyvanadventures.com` under
  Domain management, using Netlify DNS. HTTPS is automatic. `www` redirects to the bare domain
  (`netlify.toml`).
- **Statistics passphrase:** Site configuration → Environment variables → add `STATS_KEY` with a
  long passphrase (scope: Functions). Redeploy once afterwards.
- **Email for contact@:** Netlify doesn't do email. Use free forwarding such as ImprovMX:
  sign up, then add its two MX records and the SPF TXT record it gives you in Netlify DNS.
  Also add a DMARC record (`_dmarc` TXT `v=DMARC1; p=quarantine; rua=mailto:contact@stanleyvanadventures.com`)
  so nobody can spoof the domain.

## Statistics

Open `/stats/` and enter the passphrase. Tick **Leave out my own visits on this device** on every
phone and computer you use, so your own visits don't count.

- `site/js/hit.js` keeps one page view in memory and sends it once as the visitor leaves
  (`sendBeacon` to `/api/hit`). No cookies, no storage, no third parties. Bots that don't run
  JavaScript never trigger it, and the function also drops crawlers by user agent.
- `hit.mts` adds the country, browser and OS family, and a visitor hash made with a random salt
  that is replaced daily (`salt/<day>` in Netlify Blobs, deleted the next day). IPs and user agents are never stored.
- `stats.mts` folds single visits older than yesterday into one total per day (`d/<day>`) and
  deletes them, so storage stays small and nothing personal outlives two days.
- Cost: one function call per real page view, plus a few per look at the statistics.

Tag links you share so they show up under **Campaigns**, e.g.
`https://stanleyvanadventures.com/?utm_source=youtube&utm_medium=description&utm_campaign=foggy-lake`
(or simply `?ref=instagram`).

Testing locally: `STATS_KEY=test npx netlify-cli dev`, open http://localhost:8888, and use `test` on `/stats/`.

## Bots and credits

Scanners constantly probe for `/wp-admin`, `/xmlrpc.php`, `/.env` and the like. `netlify.toml`
answers the common ones with an empty 404 (`gone.txt`, 1 byte) instead of the 404 page. Netlify
still counts each request; it just costs almost no bandwidth. Long cache headers on `/fonts` and
`/media` cut repeat traffic too.

To stop probes before they reach Netlify at all (zero credits), the domain would need to go
through Cloudflare's free plan with a WAF rule blocking those paths. Worth doing if the
Netlify usage page ever shows request counts climbing.

## Adding things

Media is prepared by the pipeline script in the portfolio repo (`scripts/stanley-media.js`, run
with `npm run stanley-media` there), which writes `media/` and `data/media.js`. Copy the results
into `site/`. Then add an entry to `site/data/collection.js`; the comment at its top explains each field.

| What | Master file | Notes |
|---|---|---|
| Film cover | `stanley-src/films/<videoId>.jpg` | YouTube `maxresdefault.jpg`; letterbox bars are trimmed automatically |
| Still frame | `stanley-src/stills/<slug>.jpg` | A full-resolution export of a real frame. Record the second (`t`) it comes from: the caption links to that moment |
| Colour grade | `stanley-src/grades/<slug>.before.jpg` and `<slug>.after.jpg` | The **same frame**, same resolution: camera original and final grade |
| Recording | `stanley-src/sounds/<slug>.wav` (or flac/mp3/m4a) | Original field recordings only. Becomes AAC plus waveform peaks |

**Selected films**, **Colour & Light** and **The Sound of Places** are hidden for now (see the
comments in `index.html`). The last two appear on their own once `grades` / `sounds` have entries.

When adding a film, also add it to the JSON-LD block in `index.html` (`hasPart`), to `FILMS` in
`tools/journal-template.mjs`, and bump the home date in `STATIC` at the top of `tools/journal.mjs`
(`sitemap.xml` is generated now: do not edit it by hand).

## Stan's Journal

`/journal/` is a set of static articles generated from Markdown. Text lives in `content/journal/*.md`,
photos are imported with `npm run journal-media`, and `npm run journal` writes the pages, the RSS feed and
`sitemap.xml`. `npm run upload` runs that build first. How to publish an article, how the SEO is wired and
what to write next: [docs/journal.md](docs/journal.md).

## Things to remember

- **CSP hash:** `netlify.toml` allows exactly one inline script, by hash:
  `document.documentElement.classList.add("js");` in `index.html`. If you change that line,
  recompute the hash (`node -e "console.log(require('crypto').createHash('sha256').update('<script text>').digest('base64'))"`)
  or the page loses its JS styling.
- **Cache:** fonts are cached for a year and media for 30 days. If you replace a media file
  under the same name, give it a new name instead. CSS/JS revalidate on every load; no action needed.
- **New icons:** replace `src-assets/avatar.jpg` and run `npm run icons`.
- `security.txt` expires on 2027-12-22: bump the date yearly.
