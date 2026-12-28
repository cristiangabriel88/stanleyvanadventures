// Refreshes the film covers from YouTube (npm run films). Needs ffmpeg.
// For every film in site/data/collection.js it downloads the current thumbnail (maxresdefault, else sddefault),
// and remakes the cover only if it changed: letterbox bars trimmed, AVIF + WebP at 640 px and full width
// (up to 1280) in site/media/films/. A remade cover gets a new "v" in site/data/media.js, which the pages add
// to its address (?v=...), so browsers fetch it at once instead of keeping the old one for the 30-day media cache.
// "yt" remembers which YouTube image a cover was made from. Pass ids to remake those anyway: npm run films -- <id>
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = join(import.meta.dirname, '..'), site = join(root, 'site'), out = join(site, 'media/films');
const mediaFile = join(site, 'data/media.js');
const mediaText = readFileSync(mediaFile, 'utf8');
const media = JSON.parse(mediaText.replace(/^[^{]*/, '').replace(/;\s*$/, ''));
globalThis.window = {};
new Function(readFileSync(join(site, 'data/collection.js'), 'utf8'))();
const ids = (window.STANLEY.films || []).map((f) => f.id);
const force = new Set(process.argv.slice(2));
const tmp = mkdtempSync(join(tmpdir(), 'films-'));

const ff = (args) => run('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { maxBuffer: 1 << 24 });
async function fetchThumb(id) {
  for (const name of ['maxresdefault', 'sddefault']) {
    const res = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  throw new Error(`No thumbnail on YouTube for ${id}`);
}
// Black bars at the top and bottom: only rows that are black right across, so a dark scene is never cut.
async function bars(src) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src]);
  const [W, H] = stdout.trim().split(',').map(Number);
  const { stdout: px } = await run('ffmpeg', ['-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 });
  const dark = (y) => { let n = 0; for (let x = 0; x < W; x++) if (px[y * W + x] > 28) n++; return n < W * 0.005; };
  let top = 0, bottom = 0;
  while (top < H / 8 && dark(top)) top++;
  while (bottom < H / 8 && dark(H - 1 - bottom)) bottom++;
  return { W, H, top, h: H - top - bottom };
}
// how alike the thumbnail (bars trimmed) and a cover are, 0 to 1
async function ssim(a, b) {
  const { W, top, h } = await bars(a);
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', a, '-i', b, '-lavfi', `[0]crop=${W}:${h}:0:${top},scale=320:180[x];[1]scale=320:180[y];[x][y]ssim`, '-f', 'null', '-']);
  return Number(/All:([\d.]+)/.exec(stderr)?.[1] ?? 0);
}
async function make(id, src) {
  const { W, top: y, h } = await bars(src);
  const full = Math.min(1280, W), widths = [640, full];
  for (const w of widths) {
    const vf = `crop=${W}:${h}:0:${y},scale=${w}:-2:flags=lanczos,format=yuv420p`;
    await ff(['-i', src, '-vf', vf, '-map_metadata', '-1', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', join(out, `${id}-${w}.webp`)]);
    await ff(['-i', src, '-vf', vf, '-map_metadata', '-1', '-frames:v', '1', '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '27', '-cpu-used', '4', join(out, `${id}-${w}.avif`)]);
  }
  const { stdout: size } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(out, `${id}-${full}.webp`)]);
  const [ow, oh] = size.trim().split(',').map(Number);
  // the average colour, shown while the picture loads
  const { stdout: px } = await run('ffmpeg', ['-hide_banner', '-v', 'error', '-i', join(out, `${id}-${full}.webp`), '-vf', 'scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer' });
  const color = '#' + [...px.subarray(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('');
  return { w: ow, h: oh, widths, color };
}

let changed = [];
try {
  for (const id of ids) {
    const key = `films/${id}`, old = media[key];
    const jpg = await fetchThumb(id), yt = createHash('sha256').update(jpg).digest('hex').slice(0, 12);
    if (old?.yt === yt && !force.has(id)) { console.log(`${id}  unchanged`); continue; }
    const src = join(tmp, `${id}.jpg`);
    writeFileSync(src, jpg);
    // first run for a cover made before this tool: keep it if YouTube still shows the same picture
    if (old && !old.yt && !force.has(id) && (await ssim(src, join(out, `${id}-${old.widths.at(-1)}.webp`))) > 0.97) {
      media[key] = { ...old, yt };
      console.log(`${id}  unchanged`);
      continue;
    }
    media[key] = { ...(await make(id, src)), v: yt.slice(0, 8), yt };
    changed.push(id);
    console.log(`${id}  new cover ${media[key].w}x${media[key].h}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// media.js keeps its layout: one line per picture
const head = mediaText.slice(0, mediaText.indexOf('{'));
writeFileSync(mediaFile, `${head}{\n${Object.entries(media).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n};\n`);
console.log(changed.length ? `${changed.length} cover(s) remade. Run npm run journal (or npm run build) so the journal pages pick them up.` : 'All covers are current.');
