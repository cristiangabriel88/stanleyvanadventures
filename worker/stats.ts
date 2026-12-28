// Gives the statistics page (site/stats/) the visits added up by day, to whoever knows the passphrase in STATS_KEY.
// It also tidies up as it goes: single visits older than yesterday are folded into one total per day and deleted,
// so what is kept stays small and the visitor hashes do not outlive the day after.
import { createHash, timingSafeEqual } from 'node:crypto';
import { allowedRate, type Env, schema } from './db';
import { addDays, type Day, dayOf, mergeDays, sumDay, type Visit } from './shape';

const hash = (s: string): Buffer => createHash('sha256').update(s).digest();
const allowed = (given: string | null, key: string | undefined): boolean => !!key && !!given && timingSafeEqual(hash(given), hash(key));
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
const parse = <T>(rows: { data: string }[]): T[] => rows.map((r) => { try { return JSON.parse(r.data) as T; } catch { return null; } }).filter(Boolean) as T[];

export async function stats(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'GET') return json({ error: 'GET only.' }, 405);
  if (!(await allowedRate(env.STATS_LIMIT, req))) return json({ error: 'Too many tries. Wait a minute.' }, 429);
  const key = env.STATS_KEY;
  if (!key) return json({ error: 'STATS_KEY is not set in Cloudflare yet.' }, 503);
  // the page sends it percent-encoded, since a header cannot carry every letter
  let given: string | null = null;
  try { given = decodeURIComponent(req.headers.get('x-stats-key') ?? ''); } catch { /* malformed */ }
  if (!allowed(given, key)) return json({ error: 'That is not the passphrase.' }, 401);

  const asked = new URL(req.url).searchParams.get('from') ?? '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : '';
  const db = env.DB;
  await schema(db);
  const today = dayOf(Date.now()), yesterday = addDays(today, -1);
  const dayRow = async (day: string): Promise<Day | null> => parse<Day>((await db.prepare('SELECT data FROM days WHERE day = ?').bind(day).all<{ data: string }>()).results)[0] ?? null;
  const visitsOf = async (day: string): Promise<Visit[]> => parse<Visit>((await db.prepare('SELECT data FROM visits WHERE day = ?').bind(day).all<{ data: string }>()).results);

  // fold every day before yesterday into its total
  const old = (await db.prepare('SELECT DISTINCT day FROM visits WHERE day < ?').bind(yesterday).all<{ day: string }>()).results;
  for (const { day } of old) {
    let sum = sumDay(day, await visitsOf(day));
    const had = await dayRow(day);
    if (had) sum = mergeDays(had, sum);
    await db.batch([
      db.prepare('INSERT OR REPLACE INTO days (day, data) VALUES (?, ?)').bind(day, JSON.stringify(sum)),
      db.prepare('DELETE FROM visits WHERE day = ?').bind(day),
    ]);
  }

  // the totals asked for, then yesterday and today as they stand
  const days = parse<Day>((await db.prepare('SELECT data FROM days WHERE day >= ? AND day < ? ORDER BY day').bind(from, yesterday).all<{ data: string }>()).results);
  for (const day of [yesterday, today]) {
    if (day < from) continue;
    let d = sumDay(day, await visitsOf(day));
    // a day folded away earlier, then visited again
    const had = await dayRow(day);
    if (had) d = mergeDays(had, d);
    days.push(d);
  }
  days.sort((a, b) => a.day.localeCompare(b.day));
  const first = (await db.prepare('SELECT MIN(day) AS day FROM (SELECT day FROM days UNION SELECT day FROM visits)').first<{ day: string | null }>())?.day ?? today;
  return json({ today, first, days });
}
