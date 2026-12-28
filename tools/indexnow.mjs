// Tells Bing, DuckDuckGo, Yandex and the other IndexNow engines that pages changed (npm run indexnow).
// Run it after a deploy is live, not before: they fetch the pages straight away.
// With no arguments it sends every page in the sitemap; or name paths: npm run indexnow -- /journal/some-slug/
// The key below must match the file site/<key>.txt, which proves the site is ours.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const KEY = 'a4f7403cb542a58f859b7f6701c68132';
const HOST = 'stanleyvanadventures.com', SITE = `https://${HOST}`;
const root = join(import.meta.dirname, '..');

const args = process.argv.slice(2);
const urlList = args.length
  ? args.map((p) => (p.startsWith('http') ? p : SITE + (p.startsWith('/') ? p : `/${p}`)))
  : [...readFileSync(join(root, 'site/sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
});
// 200 and 202 both mean accepted; 403 means the key file is not live yet (deploy first).
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URL(s).`);
if (!res.ok) { console.log(await res.text()); process.exit(1); }
