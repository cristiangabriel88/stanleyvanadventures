# Stan's Journal: how it works, how to publish, what to write next

## How it is built

The journal is plain static HTML, generated on your computer and committed like the rest of `site/`.
Cloudflare also runs `npm run journal` on every deploy (as part of `npm run build`), so a forgotten rebuild is caught there.

```
content/journal/<slug>.md       one article: front matter + text
content/journal/images.json     photo name -> master file in the photo folder
content/journal/media.json      generated: photo sizes (do not edit)
tools/journal-media.mjs         photos -> AVIF + WebP in site/media/journal/ (needs ffmpeg)
tools/journal.mjs               articles -> site/journal/, feed, sitemap
tools/journal-template.mjs      the one page template, film list, structured data
site/css/journal.css            journal styles (the homepage never loads it)
site/js/journal.js              fade-in on scroll; pages are complete without it
```

What the generator writes on every run:

- `site/journal/<slug>/index.html` for each published article, and `site/journal/index.html`
- `site/journal/feed.xml` (RSS)
- `site/sitemap.xml`: home, privacy, the journal index and every published article, each with its photos

`npm run build` runs the generator first, so a deploy always carries a current sitemap and feed.

### SEO in one place

| What | Where it comes from |
|---|---|
| `<title>` | `seoTitle` + " · Stanley Van Adventures" |
| Meta description, social card text | `description` (kept under 165 characters, the build checks) |
| Canonical URL | `https://stanleyvanadventures.com/journal/<slug>/`, always with the trailing slash |
| Social card image | `site/media/journal/og/<slug>.jpg`, 1200 × 630, cut from the opening photo |
| Structured data | `BlogPosting` + `BreadcrumbList` per article, `Blog` on the index. The homepage holds `WebSite`, `Person`, `CreativeWorkSeries` (with the van and the films). All pages share the same `@id`s, so Google sees one site, one author, one series |
| Images | Descriptive file names, alt text and captions from the article, real width and height, AVIF with WebP behind it, lazy below the first photo, listed in the sitemap |
| Films | `video:` links one film under the article. `VideoObject` stays on the homepage only, because an article is not a video watch page |

Not used, on purpose: meta keywords, FAQ or review markup, hidden text.

## Publishing an article

1. **Photos.** Put them in the photo folder. For each one, add a line to `content/journal/images.json`:
   `"vw-t4-what-it-shows": "folder/file.jpg"`. The name on the left becomes the file name Google sees, so
   describe the picture in it. Then run `npm run journal-media`.
   The photo folder is set at the top of `tools/journal-media.mjs` (or in the `JOURNAL_PHOTOS` environment variable).
2. **Text.** Copy an existing file in `content/journal/` and change it:

   ```
   ---
   title: What the reader sees as the heading
   seoTitle: What Google shows, with the search words in it
   description: One or two sentences, under 165 characters.
   slug: the-url-part
   author: Cristian Gabriel
   date: 2027-01-15
   updated: 2027-01-15
   image: name-of-the-opening-photo
   imageAlt: What is in that photo.
   category: Interior
   order: 1
   related: another-slug, a-third-slug
   video: MDwFxk2AR1I
   draft: true
   ---

   First paragraph (set larger).

   ## A heading

   Text with a [link](/journal/another-slug/), **bold** and *italics*.

   ::figure name-of-a-photo
   alt: What is in it.
   caption: A short line under it.

   ::pair
   before: photo-name | alt text | caption
   after: photo-name | alt text | caption
   ```

   `order` sorts articles that share a date. `video` is a YouTube id from the list in `tools/journal-template.mjs`
   (add new films there). `ogImage` can override the social card image.
3. **Preview.** `npm run journal`, then open `site/journal/<slug>/index.html` through `npm run dev`.
   While `draft: true` the article is not built, not linked and not in the sitemap or feed.
4. **Publish.** Set `draft: false`, set `date`, commit and push to `main`: Cloudflare deploys it. Then `npm run indexnow -- /journal/<slug>/`.

If something is missing (a photo, alt text, a link to a draft), the build stops and says what.

**Changing an article later:** edit the text and set `updated` to the day. **Never change a slug** once it is
live. If you must, add a `site/_redirects` file with the line `/journal/old-slug/ /journal/new-slug/ 301`.

## Telling Google

Search Console verification is on the domain (DNS) and nothing here touches it.

1. Open [Search Console](https://search.google.com/search-console) and choose the `stanleyvanadventures.com` property.
2. **Sitemaps** → enter `sitemap.xml` → **Submit**. If it is already listed, open it and it shows the last read; Google re-reads it on its own after each deploy.
3. For a new article you want picked up quickly: **URL inspection** → paste the article address → **Request indexing**.
4. After a week, look at **Pages** (indexed or not, and why) and **Enhancements** (breadcrumbs).
5. To check an article's structured data any time: [Rich Results Test](https://search.google.com/test/rich-results).

## What to write next

Ideas only. None of this is written or published: each needs your own facts, photos and opinions.
Ordered by how much you can say that generic campervan sites cannot.

### The Fischer Piccolo conversion (nobody else has this)

| # | Working title | What the searcher wants | You already have |
|---|---|---|---|
| 1 | Fischer Wohnmobile Piccolo: a full tour of the original T4 conversion | To see one, inside and out | Interior and exterior photos |
| 2 | What we know about Fischer Wohnmobile | Who built these, when, how many | Decals, any paperwork or plates in the van |
| 3 | The Piccolo pop-top: how it opens, sleeps and leaks (or doesn't) | How a T4 pop-top works in practice | Pop-top photos, lining article |
| 4 | Every cupboard in a Fischer Piccolo | Storage layout ideas for a T4 | Kitchen and cabinet photos |
| 5 | The original fridge, stove and sink after 30 years | Do old camper appliances still work | Kitchen photos |
| 6 | Piccolo paint and decals: the turquoise and the dots | Original colours, decal details | Decal close-ups |
| 7 | Swivel seats and the table: living room in ten seconds | How the seating converts | Interior photos |
| 8 | Sleeping in a VW T4 high roof: the bed, up and down | Bed size and comfort | Bed photos from the van-life folder |

### Owning a 1993 T4 2.4D

| # | Working title | What the searcher wants | You already have |
|---|---|---|---|
| 9 | Living with the 2.4D: slow, simple, honest | Is the 2.4 diesel enough | Engine bay photos |
| 10 | What a 1993 T4 costs to keep on the road for a year | Real running costs | Your receipts |
| 11 | What I check before every trip | A pre-trip checklist for an old van | Tools-out photos |
| 12 | The tools I carry and the ones I have actually used | What to pack for breakdowns | Tools-out-at-camp photos |
| 13 | Rust on a T4: where ours had it | Where to look before buying | Underbody, door channel, chassis rail photos |
| 14 | Buying a 30-year-old campervan: what I would look at now | A buyer's guide from experience | As-bought photos |
| 15 | First year with the manual gearbox | Was the swap worth it | Gearbox article |
| 16 | One summer with air conditioning in a T4 | Does retrofitted AC help | AC article |
| 17 | Replacing the floor after finding rot | How to repair a camper floor | Floor rot and new floor photos |
| 18 | Steering wheel off: what was behind it | The job those photos belong to | Steering wheel photos |

### Small improvements

| # | Working title | What the searcher wants | You already have |
|---|---|---|---|
| 19 | A USB socket by the bed | Adding 12 V / USB to an old camper | USB socket photos |
| 20 | A storage tray under the dashboard | Cab storage for a T4 | Dash tray photos |
| 21 | A curtain between cab and living space | Privacy and warmth at night | Cab divider photos |
| 22 | New sliding door panel | Re-trimming a T4 sliding door | Door panel photo |
| 23 | LED light and speakers at the back | Lighting a camper on 12 V | Rear LED photo |
| 24 | Power for filming: what charges what | Campervan power without a big install | Your setup |
| 25 | Keeping damp out of an old campervan | Moisture and mould prevention | Your routine |
| 26 | Putting Stan away for winter | Winter storage for a T4 | Snow photo |

### Camping and travel

| # | Working title | What the searcher wants | You already have |
|---|---|---|---|
| 27 | Winter camping in a T4 without a heater you trust | Staying warm in an old van | Winter Escape film |
| 28 | Camping by a lake in the fog | A quiet trip, in pictures | Foggy Lake film, stills |
| 29 | Campervan camping in Romania: what it is really like | Where and how to camp | Trips folder |
| 30 | Rainy days in a small van | What you do when it rains | 23 Minutes of Focus film |
| 31 | Forest camping in some of Europe's oldest mountains | The trip behind the film | Mountains film |
| 32 | Working from a campervan for a day | Remote work from a van | Laptop photos |

### Filming

| # | Working title | What the searcher wants | You already have |
|---|---|---|---|
| 33 | How I film a silent camping video alone | No-talking vanlife filmmaking | "Beyond the frame" on the homepage |
| 34 | Recording rain, rivers and fire with a small recorder | Nature sound recording | Zoom H1 notes |
| 35 | Colour grading fog | F-Log to finished frame | Before/after frames |
| 36 | The camera kit that fits in one cupboard | Minimal filming kit | Kit list on the homepage |

**Suggested order:** 1, 13, 17, 9, 14, then one camping piece each time a film goes out, linked both ways
(article → film, film description → article). One good article a month is plenty.

For each new film: add it to `FILMS` in `tools/journal-template.mjs`, and think about which article it belongs under.
