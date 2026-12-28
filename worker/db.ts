// What the Worker is given by Cloudflare (wrangler.jsonc), and the statistics tables in D1.
// Three small tables, made on first use, so there is no migration step:
//   salts  (day, value)    the day's random salt for the visitor hash; older ones are deleted
//   visits (id, day, data) single page views, kept until stats.ts folds them into their day
//   days   (day, data)     one total per day, what /stats/ shows
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  STATS_KEY?: string;
  HIT_LIMIT?: RateLimit;
  STATS_LIMIT?: RateLimit;
}

// the few Cloudflare types used here, so no extra package is needed
export interface D1Result<T> { results: T[] }
export interface D1Statement { bind(...v: unknown[]): D1Statement; run(): Promise<unknown>; all<T>(): Promise<D1Result<T>>; first<T>(): Promise<T | null> }
export interface D1Database { prepare(sql: string): D1Statement; batch(s: D1Statement[]): Promise<unknown[]> }
export interface Fetcher { fetch(req: Request): Promise<Response> }
export interface RateLimit { limit(o: { key: string }): Promise<{ success: boolean }> }

let ready: Promise<unknown> | null = null;
export const schema = (db: D1Database): Promise<unknown> => (ready ??= db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, value TEXT NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, day TEXT NOT NULL, data TEXT NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS visits_day ON visits (day)'),
  db.prepare('CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, data TEXT NOT NULL)'),
]).catch((e) => { ready = null; throw e; }));

/** Rate limit per IP; lets everything through where the binding is missing (local dev). */
export const allowedRate = async (limit: RateLimit | undefined, req: Request): Promise<boolean> =>
  !limit || (await limit.limit({ key: req.headers.get('cf-connecting-ip') ?? 'unknown' })).success;
