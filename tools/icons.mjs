// Makes the site's icons from the YouTube channel avatar (src-assets/avatar.jpg, 900x900,
// a round badge on white). Needs ffmpeg on PATH. Run: npm run icons
//
//   site/favicon.ico            32 px, the badge cut out on transparent
//   site/icon-192.png           192 px, transparent (browsers, manifest)
//   site/icon-512.png           512 px, on spruce with padding (manifest, "maskable")
//   site/apple-touch-icon.png   180 px, on spruce (iOS fills transparency with black)
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const src = join(root, 'src-assets', 'avatar.jpg');
const out = (f) => join(root, 'site', f);
const SPRUCE = '0x18221D';

// The badge's outer ring: centre and radius in the 900 px master.
const CX = 450, CY = 450, R = 431;
// Soft 1.5 px edge, so the cut-out stays smooth once scaled down.
const cut = `crop=${2 * R}:${2 * R}:${CX - R}:${CY - R},format=rgba,`
  + `geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*clip((${R}-hypot(X-${R},Y-${R}))/1.5,0,1)'`;

const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

// transparent ones
ff(['-i', src, '-vf', `${cut},scale=32:32:flags=lanczos`, out('favicon.ico')]);
ff(['-i', src, '-vf', `${cut},scale=192:192:flags=lanczos`, out('icon-192.png')]);

// on spruce: the badge, padded, laid over a solid square
const onSpruce = (size, badge, file) => ff([
  '-f', 'lavfi', '-i', `color=c=${SPRUCE}:s=${size}x${size}`,
  '-i', src,
  '-filter_complex', `[1:v]${cut},scale=${badge}:${badge}:flags=lanczos[b];[0:v][b]overlay=(W-w)/2:(H-h)/2:format=auto,format=rgb24`,
  '-frames:v', '1', out(file),
]);
onSpruce(180, 160, 'apple-touch-icon.png');
onSpruce(512, 410, 'icon-512.png'); // badge inside the maskable safe zone (80%)

console.log('Icons written to site/.');
