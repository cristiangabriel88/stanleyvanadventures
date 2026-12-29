// Makes dist/, the folder Cloudflare serves (npm run build; Cloudflare runs it on every push, see README).
// It is site/ as it is, with one change: every page's links to the CSS and JS files get ?v=<content hash>, and
// those files get a one-year cache in dist/_headers. A changed file gets a new hash, so browsers fetch it again;
// an unchanged one is never asked for twice. site/ itself keeps plain links, so npm run dev is never stuck on old files.
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..'), site = join(root, 'site'), out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
cpSync(site, out, { recursive: true });

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const hashes = new Map();
for (const dir of ['css', 'js', 'data', 'stats', 'pack-the-van']) for (const f of walk(join(out, dir)).filter((f) => /\.(css|js)$/.test(f))) {
  hashes.set(relative(out, f).replace(/\\/g, '/'), createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10));
}
// src="js/stanley.js", href="/css/stanley.css" and the like, relative or from the root
const ref = new RegExp(`((?:src|href)=")(/?)(${[...hashes.keys()].map((k) => k.replace(/[.]/g, '\\.')).join('|')})"`, 'g');
let n = 0;
for (const f of walk(out).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  const next = html.replace(ref, (_, attr, slash, path) => { n++; return `${attr}${slash}${path}?v=${hashes.get(path)}"`; });
  if (next !== html) writeFileSync(f, next);
}
// /stats/ keeps its no-store rule: its links are versioned too, but it gets no long cache.
appendFileSync(join(out, '_headers'), `
# ---------- added by tools/build.mjs: CSS and JS links carry ?v=<hash>, so they can be kept for a year ----------
${['css', 'js', 'data', 'pack-the-van/css', 'pack-the-van/js'].map((d) => `/${d}/*
  Cache-Control: public, max-age=31536000, immutable`).join('\n')}
`);

const files = walk(out), size = files.reduce((a, f) => a + statSync(f).size, 0);
const big = files.filter((f) => statSync(f).size > 25 * 1024 * 1024);
if (big.length) { console.error(`Cloudflare serves files up to 25 MiB. Too big:\n- ${big.map((f) => relative(out, f)).join('\n- ')}`); process.exit(1); }
console.log(`dist/: ${files.length} files, ${(size / 1e6).toFixed(1)} MB. Versioned ${n} CSS/JS links.`);
