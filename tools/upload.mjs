// Makes the folder to drag into Netlify by hand (npm run upload). It holds the site and the function sources,
// not a finished build, because Netlify only sets up the statistics functions when it builds the upload itself.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), out = join(root, 'netlify-upload');
const PARTS = ['site', 'netlify', 'netlify.toml', 'package.json', 'package-lock.json'];
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const p of PARTS) {
  if (!existsSync(join(root, p))) { console.error(`Missing ${p}. Run npm install first.`); process.exit(1); }
  cpSync(join(root, p), join(out, p), { recursive: true });
}
const size = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((a, f) => a + size(join(p, f)), 0) : statSync(p).size);
console.log(`Drag this folder into Netlify, on the project's Deploys page (${(size(out) / 1e6).toFixed(1)} MB):\n${out}`);
