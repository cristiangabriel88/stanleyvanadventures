// Imports the journal photographs (npm run journal-media). Needs ffmpeg.
// content/journal/images.json maps the name a photo is served under to its master file in the photo folder.
// Each becomes AVIF + WebP at two widths in site/media/journal/, rotated upright and stripped of EXIF
// (phone photos carry GPS). Sizes go to content/journal/media.json for the page builder.
// Only missing files are made: to redo one, delete its outputs. Then run npm run journal.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..');
const FROM = process.env.JOURNAL_PHOTOS || 'C:/Users/Cristian/Pictures/Stan the van google images';
const src = join(root, 'content/journal'), out = join(root, 'site/media/journal');
const images = JSON.parse(readFileSync(join(src, 'images.json'), 'utf8'));
const sizesFile = join(src, 'media.json');
const sizes = existsSync(sizesFile) ? JSON.parse(readFileSync(sizesFile, 'utf8')) : {};
mkdirSync(join(out, 'og'), { recursive: true });

const ff = (args) => run('ffmpeg', ['-v', 'error', '-y', ...args]);
const probe = async (file) => {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]);
  const [w, h] = stdout.trim().split(',').map(Number);
  return { w, h };
};
// Phone JPEGs are full range; both outputs are written as ordinary limited-range 4:2:0 so colours match everywhere.
const scale = (w) => `scale=${w}:-2:flags=lanczos:in_range=pc:out_range=tv,format=yuv420p`;
const COLOUR = ['-color_range', 'tv', '-colorspace', 'bt470bg', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1'];

async function one(name, rel) {
  const master = join(FROM, rel);
  if (!existsSync(master)) throw new Error(`Missing photo for ${name}: ${master}`);
  // a first small render tells the upright size, whatever the EXIF orientation says
  const test = join(out, `${name}-probe.webp`);
  await ff(['-i', master, '-vf', 'scale=iw/4:-2', '-frames:v', '1', test]);
  const up = await probe(test);
  const { rmSync } = await import('node:fs'); rmSync(test);
  const full = { w: up.w * 4, h: up.h * 4 };
  const portrait = full.h > full.w;
  const widths = (portrait ? [540, 1080] : [720, 1440]).filter((w) => w <= full.w);
  for (const w of widths) {
    const webp = join(out, `${name}-${w}.webp`), avif = join(out, `${name}-${w}.avif`);
    if (!existsSync(webp)) await ff(['-i', master, '-vf', scale(w), '-map_metadata', '-1', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', webp]);
    if (!existsSync(avif)) await ff(['-i', master, '-vf', scale(w), '-map_metadata', '-1', '-frames:v', '1', '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '27', '-cpu-used', '4', ...COLOUR, avif]);
  }
  const big = await probe(join(out, `${name}-${widths.at(-1)}.webp`));
  sizes[name] = { w: big.w, h: big.h, widths };
}

// share images: 1200 x 630 JPEG cut from each article's opening photograph
async function og() {
  for (const f of readdirSync(src).filter((f) => f.endsWith('.md'))) {
    const head = readFileSync(join(src, f), 'utf8').split(/^---$/m)[1] || '';
    const slug = /^slug:\s*(.+)$/m.exec(head)?.[1].trim(), image = /^image:\s*(.+)$/m.exec(head)?.[1].trim();
    if (!slug || !image || !images[image]) continue;
    const file = join(out, 'og', `${slug}.jpg`);
    if (!existsSync(file)) await ff(['-i', join(FROM, images[image]), '-vf', 'scale=1200:630:force_original_aspect_ratio=increase:flags=lanczos,crop=1200:630', '-map_metadata', '-1', '-frames:v', '1', '-q:v', '3', file]);
  }
}

const todo = Object.entries(images);
let next = 0, done = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < todo.length) { const [name, rel] = todo[next++]; await one(name, rel); process.stdout.write(`\r${++done}/${todo.length} photos`); }
}));
await og();
writeFileSync(sizesFile, JSON.stringify(Object.fromEntries(Object.entries(sizes).filter(([k]) => images[k]).sort()), null, 1) + '\n');
const total = readdirSync(out, { recursive: true }).reduce((a, f) => { const s = statSync(join(out, f)); return a + (s.isFile() ? s.size : 0); }, 0);
console.log(`\nJournal media: ${todo.length} photos, ${(total / 1e6).toFixed(1)} MB in site/media/journal`);
