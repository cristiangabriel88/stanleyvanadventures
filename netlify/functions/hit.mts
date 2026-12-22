// Receives one page view from site/js/hit.js and keeps it until stats.mts adds it into its day.
// The address and the user agent are never stored. To tell visitors apart within one day only, they are hashed
// together with a random salt that is replaced every day and then deleted, so the hash cannot be traced back to
// anyone, nor matched with the next day's.
import { createHash, randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { Config, Context } from '@netlify/functions';
import { cleanVisit, dayOf, isBot, MAX_BYTES, uaOf, type Visit } from '../lib/shape.mts';

const no = (status: number): Response => new Response(null, { status });

// a warm function keeps the day's salt, saving a read per visit
let salt: { day: string; value: string } | null = null;

async function saltOf(day: string): Promise<string> {
  if (salt?.day === day) return salt.value;
  const store = getStore({ name: 'stats', consistency: 'strong' });
  let value = await store.get(`salt/${day}`);
  if (!value) {
    // the first visit of the day makes it; if two race, the one that was written first wins
    await store.set(`salt/${day}`, randomBytes(32).toString('hex'), { onlyIfNew: true });
    value = (await store.get(`salt/${day}`)) ?? '';
    // and yesterday's is gone for good
    const { blobs } = await store.list({ prefix: 'salt/' });
    await Promise.all(blobs.filter((b) => b.key < `salt/${day}`).map((b) => store.delete(b.key)));
  }
  salt = { day, value };
  return value;
}

export default async (req: Request, context: Context): Promise<Response> => {
  if (req.method !== 'POST') return no(405);
  // only the site's own pages may send
  const from = req.headers.get('origin');
  try { if (!from || new URL(from).host !== new URL(req.url).host) return no(403); } catch { return no(403); }
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return no(413);
  const ua = req.headers.get('user-agent') ?? '';
  if (isBot(ua)) return no(204);
  const body = await req.text();
  if (body.length > MAX_BYTES) return no(413);
  let v: ReturnType<typeof cleanVisit> = null;
  try { v = cleanVisit(JSON.parse(body)); } catch { /* not JSON */ }
  if (!v) return no(400);

  const now = Date.now(), day = dayOf(now);
  const s = await saltOf(day);
  const u = createHash('sha256').update(`${s}|${context.ip}|${ua}`).digest('hex').slice(0, 16);
  const visit: Visit = { ...v, c: (context.geo?.country?.code ?? '').slice(0, 2), ...uaOf(ua, v.t), u, at: now };
  await getStore('stats').setJSON(`v/${day}/${v.id}`, visit);
  return no(204);
};

export const config: Config = { path: '/api/hit', method: 'POST', rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
