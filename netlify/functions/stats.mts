// Gives the statistics page (site/stats/) the visits added up by day, to whoever knows the passphrase in STATS_KEY.
// It also tidies up as it goes: single visits older than yesterday are folded into one total per day and deleted,
// so what is kept stays small and the visitor hashes do not outlive the day after.
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import { addDays, type Day, dayOf, mergeDays, sumDay, type Visit } from '../lib/shape.mts';

const hash = (s: string): Buffer => createHash('sha256').update(s).digest();
export const allowed = (given: string | null, key: string | undefined): boolean => !!key && !!given && timingSafeEqual(hash(given), hash(key));
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** Reads many blobs, a few dozen at a time. */
async function readAll<T>(store: ReturnType<typeof getStore>, keys: string[]): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < keys.length; i += 50) {
    const got = await Promise.all(keys.slice(i, i + 50).map((k) => store.get(k, { type: 'json' }).catch(() => null)));
    out.push(...(got.filter(Boolean) as T[]));
  }
  return out;
}

export default async (req: Request): Promise<Response> => {
  const key = process.env.STATS_KEY;
  if (!key) return json({ error: 'STATS_KEY is not set in Netlify yet.' }, 503);
  // the page sends it percent-encoded, since a header cannot carry every letter
  let given: string | null = null;
  try { given = decodeURIComponent(req.headers.get('x-stats-key') ?? ''); } catch { /* malformed */ }
  if (!allowed(given, key)) return json({ error: 'That is not the passphrase.' }, 401);

  const from = /^\d{4}-\d{2}-\d{2}$/.test(new URL(req.url).searchParams.get('from') ?? '') ? new URL(req.url).searchParams.get('from')! : '';
  const store = getStore({ name: 'stats', consistency: 'strong' });
  const today = dayOf(Date.now()), yesterday = addDays(today, -1);

  // the single visits, by day
  const { blobs } = await store.list({ prefix: 'v/' });
  const raw = new Map<string, string[]>();
  for (const b of blobs) {
    const day = b.key.slice(2, 12);
    raw.set(day, [...(raw.get(day) ?? []), b.key]);
  }

  // fold every day before yesterday into its total
  for (const [day, keys] of raw) {
    if (day >= yesterday) continue;
    let sum = sumDay(day, await readAll<Visit>(store, keys));
    const had = await store.get(`d/${day}`, { type: 'json' }).catch(() => null) as Day | null;
    if (had) sum = mergeDays(had, sum);
    await store.setJSON(`d/${day}`, sum);
    for (let i = 0; i < keys.length; i += 50) await Promise.all(keys.slice(i, i + 50).map((k) => store.delete(k)));
    raw.delete(day);
  }

  // the totals asked for, then yesterday and today as they stand
  const { blobs: kept } = await store.list({ prefix: 'd/' });
  const days = await readAll<Day>(store, kept.map((b) => b.key).filter((k) => k.slice(2) >= from && k.slice(2) < yesterday));
  for (const day of [yesterday, today]) {
    if (day < from) continue;
    let d = sumDay(day, await readAll<Visit>(store, raw.get(day) ?? []));
    // a day folded away earlier, then visited again
    const had = kept.some((b) => b.key === `d/${day}`) ? await store.get(`d/${day}`, { type: 'json' }).catch(() => null) as Day | null : null;
    if (had) d = mergeDays(had, d);
    days.push(d);
  }
  days.sort((a, b) => a.day.localeCompare(b.day));
  const first = kept.map((b) => b.key.slice(2)).sort()[0] ?? [...raw.keys()].sort()[0] ?? today;
  return json({ today, first, days });
};

export const config: Config = { path: '/api/stats', method: 'GET', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
