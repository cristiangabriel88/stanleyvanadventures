// Receives one page view from site/js/hit.js and keeps it until stats.ts adds it into its day.
// The address and the user agent are never stored. To tell visitors apart within one day only, they are hashed
// together with a random salt that is replaced every day and then deleted, so the hash cannot be traced back to
// anyone, nor matched with the next day's.
import { createHash, randomBytes } from 'node:crypto';
import { allowedRate, type Env, schema } from './db';
import { cleanVisit, dayOf, isBot, MAX_BYTES, uaOf, type Visit } from './shape';

const no = (status: number): Response => new Response(null, { status });

// a warm Worker keeps the day's salt, saving a read per visit
let salt: { day: string; value: string } | null = null;

async function saltOf(env: Env, day: string): Promise<string> {
  if (salt?.day === day) return salt.value;
  // the first visit of the day makes it; if two race, the one that was written first wins
  await env.DB.prepare('INSERT OR IGNORE INTO salts (day, value) VALUES (?, ?)').bind(day, randomBytes(32).toString('hex')).run();
  const row = await env.DB.prepare('SELECT value FROM salts WHERE day = ?').bind(day).first<{ value: string }>();
  // and yesterday's is gone for good
  await env.DB.prepare('DELETE FROM salts WHERE day < ?').bind(day).run();
  salt = { day, value: row?.value ?? '' };
  return salt.value;
}

export async function hit(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return no(405);
  // only the site's own pages may send
  const from = req.headers.get('origin');
  try { if (!from || new URL(from).host !== new URL(req.url).host) return no(403); } catch { return no(403); }
  if (!(await allowedRate(env.HIT_LIMIT, req))) return no(429);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return no(413);
  const ua = req.headers.get('user-agent') ?? '';
  if (isBot(ua)) return no(204);
  const body = await req.text();
  if (body.length > MAX_BYTES) return no(413);
  let v: ReturnType<typeof cleanVisit> = null;
  try { v = cleanVisit(JSON.parse(body)); } catch { /* not JSON */ }
  if (!v) return no(400);

  await schema(env.DB);
  const now = Date.now(), day = dayOf(now);
  const s = await saltOf(env, day);
  const ip = req.headers.get('cf-connecting-ip') ?? '';
  const u = createHash('sha256').update(`${s}|${ip}|${ua}`).digest('hex').slice(0, 16);
  const country = String((req as Request & { cf?: { country?: string } }).cf?.country ?? '').slice(0, 2);
  const visit: Visit = { ...v, c: country === 'XX' || country === 'T1' ? '' : country, ...uaOf(ua, v.t), u, at: now };
  // sending again (back to the tab, then away) replaces the first record
  await env.DB.prepare('INSERT OR REPLACE INTO visits (id, day, data) VALUES (?, ?, ?)').bind(v.id, day, JSON.stringify(visit)).run();
  return no(204);
}
