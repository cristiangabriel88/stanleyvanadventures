# stanleyvanadventures.com

The official site of the Stanley Van Adventures YouTube channel. Plain HTML, CSS and JS with
no framework, hosted on Cloudflare Workers (free plan): the pages are static files, plus a small
Worker for private, cookieless visit statistics.

```
site/                    everything that is served (npm run build copies it to dist/)
  index.html             the page: text, hero, dialogs, SEO, JSON-LD
  404.html               "This road doesn't go anywhere." (served for any missing page)
  privacy/               privacy page (GDPR)
  pack-the-van/          the game, Pack the Van (docs/pack-the-van.md)
  stats/                 the private statistics page (passphrase)
  css/ js/ fonts/        stanley.css, stanley.js (the page), hit.js (the statistics beacon)
  data/collection.js     THE CONFIG: films, stills, grades, sounds, kit (edit this)
  data/media.js          generated: image sizes, colours, waveform peaks (do not edit)
  media/                 generated: optimised AVIF/WebP, hero loop, og.jpg
  favicon.ico, icon-*.png, apple-touch-icon.png, site.webmanifest
  robots.txt, sitemap.xml, .well-known/security.txt
  _headers               security and cache headers (Cloudflare reads it, never serves it)
  a4f7403c….txt          the IndexNow key (must stay)
worker/                  the Worker: index.ts routes /api/*, hit.ts (receives visits),
                         stats.ts (serves the totals), shape.ts (cleaning, adding up), db.ts (D1 tables)
wrangler.jsonc           Cloudflare config: domain, static assets, D1 database, rate limits
content/journal/         journal articles (Markdown) and the photo list
tools/journal*.mjs       build the journal pages, feed, sitemap and photos (docs/journal.md)
tools/pack-the-van/      drawing previews for the game (not published)
tools/build.mjs          makes dist/: site/ with versioned CSS/JS links
tools/indexnow.mjs       tells Bing and DuckDuckGo that pages changed
tools/icons.mjs          channel avatar -> favicon set (needs ffmpeg)
src-assets/avatar.jpg    the YouTube channel avatar, 900 px master for the icons
```

## Deploying

Cloudflare builds and deploys on every push to `main` on GitHub. Deploys are free, so there is
nothing to batch. Cloudflare runs `npm run build` (journal, then `tools/build.mjs` writes `dist/`)
and `npx wrangler deploy`. Watch it under Workers & Pages → stanleyvanadventures → Deployments.

1. Commit and push to `main`.
2. Once the deploy shows as done, `npm run indexnow` tells Bing and DuckDuckGo the pages changed
   (or `npm run indexnow -- /journal/new-slug/` for just one page).

Locally: `npm run dev` builds and serves the real thing, statistics included, at http://localhost:8787
(put `STATS_KEY=test` in a `.dev.vars` file to try `/stats/` with `test`). After editing `site/`,
stop it and run `npm run dev` again, since it serves `dist/`.

### First-time setup in Cloudflare (once)

1. **Add the domain:** Cloudflare dashboard → Add a domain → `stanleyvanadventures.com`, Free plan.
   Cloudflare copies the existing DNS records. Check that the MX and TXT records for email are there.
   Leave the records that point at Netlify for now, but set them to **DNS only** (grey cloud), so the
   site keeps working on Netlify during the switch. Then change the nameservers to the two Cloudflare
   gives you: at the registrar, or in Netlify → Domains if the domain was bought through Netlify.
   Wait until Cloudflare shows the domain as **Active** (minutes to a few hours).
2. **Connect the repo:** first delete the A/AAAA/CNAME records for `stanleyvanadventures.com` and
   `www` that point at Netlify (the deploy needs the name free). Then straight away: Workers & Pages →
   Create → Import a repository → GitHub → `stanleyvanadventures`. Project name `stanleyvanadventures`
   (must match `wrangler.jsonc`), build command `npm run build`, deploy command `npx wrangler deploy`,
   production branch `main`. The first deploy creates the D1 database and attaches the domain.
   The site is down only for the few minutes between deleting the records and this deploy finishing.
3. **Statistics passphrase:** the Worker → Settings → Variables and Secrets → add a **Secret**
   `STATS_KEY` with a long passphrase.
4. **www → bare domain:** Rules → Redirect Rules → Create from template "Redirect from WWW to root",
   status 301. Under DNS, add an `AAAA` record `www` → `100::`, Proxied, so the rule has
   something to catch.
5. **Email for contact@:** Email → Email Routing → forward `contact@` to your inbox. It replaces
   ImprovMX: let it replace the old MX and SPF records when it asks. Keep the DMARC record
   (`_dmarc` TXT `v=DMARC1; p=quarantine; rua=mailto:contact@stanleyvanadventures.com`).
6. **Turn off** Email Obfuscation (Scrape Shield; it is on by default) and leave Web Analytics and
   Rocket Loader off. They change the pages and inject scripts
   that the CSP blocks and the privacy page doesn't mention.
7. **Search engines:** add the site to Bing Webmaster Tools (import from Google Search Console).
8. Once the site, /stats/ and email all work from Cloudflare, delete the site on Netlify.

## Statistics

Open `/stats/` and enter the passphrase. Tick **Leave out my own visits on this device** on every
phone and computer you use, so your own visits don't count.

- `site/js/hit.js` keeps one page view in memory and sends it once as the visitor leaves
  (`sendBeacon` to `/api/hit`). No cookies, no storage, no third parties. Bots that don't run
  JavaScript never trigger it, and the Worker also drops crawlers by user agent.
- `hit.ts` adds the country, browser and OS family, and a visitor hash made with a random salt
  that is replaced daily (the `salts` table in D1, deleted the next day). IPs and user agents are never stored.
- `stats.ts` folds single visits older than yesterday into one total per day (the `days` table) and
  deletes them, so storage stays small and nothing personal outlives two days.
- Cost: one Worker call per real page view, plus one per look at the statistics. The free plan
  allows 100,000 Worker calls and 100,000 D1 writes a day. Pages, photos and fonts don't wake the Worker
  and are free. Worker request logs are off (`wrangler.jsonc`), so addresses aren't kept there either.

Tag links you share so they show up under **Campaigns**, e.g.
`https://stanleyvanadventures.com/?utm_source=youtube&utm_medium=description&utm_campaign=foggy-lake`
(or simply `?ref=instagram`).

Testing locally: see `npm run dev` under Deploying.

## Bots

Scanners constantly probe for `/wp-admin`, `/xmlrpc.php`, `/.env` and the like. They just get
the 404 page. Static files are free and unlimited on Cloudflare, so probes cost nothing. To stop
them at the edge anyway: Security → WAF → Custom rules, e.g. block when the URI path contains
`wp-` or `.php` or starts with `/.env`.

## Adding things

Media is prepared by the pipeline script in the portfolio repo (`scripts/stanley-media.js`, run
with `npm run stanley-media` there), which writes `media/` and `data/media.js`. Copy the results
into `site/`. Then add an entry to `site/data/collection.js`; the comment at its top explains each field.

| What | Master file | Notes |
|---|---|---|
| Film cover | none: `npm run films` | Downloads every film's current YouTube thumbnail and remakes only the covers that changed (bars trimmed, cache-busted via `v` in `media.js`) |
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
`sitemap.xml`. `npm run build` runs that build first. How to publish an article, how the SEO is wired and
what to write next: [docs/journal.md](docs/journal.md).

## Things to remember

- **CSP hash:** `site/_headers` allows exactly one inline script, by hash:
  `document.documentElement.classList.add("js");` in `index.html`. If you change that line,
  recompute the hash (`node -e "console.log(require('crypto').createHash('sha256').update('<script text>').digest('base64'))"`)
  or the page loses its JS styling.
- **Cache:** fonts are cached for a year and media for 30 days. If you replace a media file
  under the same name, give it a new name instead. CSS/JS are cached for a year:
  `npm run build` adds `?v=<hash>` to every link to them in `dist/`, so a changed file is
  fetched again automatically. No action needed.
- **New icons:** replace `src-assets/avatar.jpg` and run `npm run icons`.
- `security.txt` expires on 2027-12-22: bump the date yearly.
