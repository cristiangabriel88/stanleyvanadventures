// What one page view tells the statistics, shared by netlify/functions/hit.mts (which keeps it) and
// netlify/functions/stats.mts (which adds them up). Every value comes from a stranger's browser, so each one is
// checked, trimmed and capped here, and only ever shown as text.

export const MAX_BYTES = 4096;
export const TZ = 'Europe/Bucharest';

/** YYYY-MM-DD in the author's time zone, so a "day" starts at local midnight. */
export const dayOf = (t: number): string => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
export const addDays = (day: string, n: number): string => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** One page view, as kept. */
export interface Visit {
  id: string;
  p: string; nf: string; r: string; us: string; um: string; uc: string; l: string;
  t: boolean; w: string; dk: boolean; h: number; wd: number;
  s: number; sc: number; ld: number;
  sec: string[]; st: string[]; o: string[]; fm: string[]; snd: boolean;
  // added by the server
  c: string; b: string; os: string; dv: string; u: string; at: number;
}

const str = (x: unknown, max = 80, re = /[^\w .\-\/:@+%~]/g): string => (typeof x === 'string' ? x.replace(re, '').slice(0, max).trim() : '');
const int = (x: unknown, lo: number, hi: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : 0);
const list = (x: unknown, max = 40): string[] => (Array.isArray(x) ? [...new Set(x.map((y) => str(y, 60)).filter(Boolean))].slice(0, max) : []);
const WIDTHS = ['xs', 's', 'm', 'l', 'xl'];
const OUTS = ['portfolio', 'subscribe', 'youtube', 'instagram', 'email', 'film-moment', 'youtube-film'];

/** The browser's part of a visit, cleaned; null if it is not one. */
export function cleanVisit(x: unknown): Omit<Visit, 'c' | 'b' | 'os' | 'dv' | 'u' | 'at'> | null {
  if (!x || typeof x !== 'object') return null;
  const v = x as Record<string, unknown>;
  const id = str(v.id, 24, /[^0-9a-f]/g);
  if (id.length !== 24) return null;
  const path = str(v.p, 120);
  if (!path.startsWith('/')) return null;
  return {
    id, p: path, nf: str(v.nf, 120),
    r: str(v.r, 80).toLowerCase(), us: str(v.us, 60).toLowerCase(), um: str(v.um, 60).toLowerCase(), uc: str(v.uc, 60).toLowerCase(),
    l: str(v.l, 2, /[^a-z]/g),
    t: v.t === true, w: WIDTHS.includes(v.w as string) ? (v.w as string) : '', dk: v.dk === true,
    h: int(v.h, 0, 23), wd: int(v.wd, 0, 6),
    s: int(v.s, 0, 6 * 3600), sc: int(v.sc, 0, 100), ld: int(v.ld, 0, 120_000),
    sec: list(v.sec, 20), st: list(v.st, 40), o: list(v.o, 10).filter((o) => OUTS.includes(o)), fm: list(v.fm, 20), snd: v.snd === true,
  };
}

/** Crawlers and tools that run JavaScript are left out, by their own description. */
export const isBot = (ua: string): boolean => !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|python|curl|wget|httpclient|facebookexternalhit|embedly|quora|pinterest|vkshare|whatsapp|telegram|discord|skype|bingpreview/i.test(ua);

/** The family names only: the user agent itself is never kept. */
export function uaOf(ua: string, touch: boolean): { b: string; os: string; dv: string } {
  const b = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung Internet'
    : /firefox|fxios/i.test(ua) ? 'Firefox' : /crios|chrome|chromium/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Other';
  const os = /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /android/i.test(ua) ? 'Android' : /windows/i.test(ua) ? 'Windows'
    : /mac os x|macintosh/i.test(ua) ? (touch ? 'iPadOS' : 'macOS') : /cros/i.test(ua) ? 'ChromeOS' : /linux/i.test(ua) ? 'Linux' : 'Other';
  const dv = /ipad|tablet/i.test(ua) || (os === 'Android' && !/mobile/i.test(ua)) || os === 'iPadOS' ? 'Tablet'
    : /mobi|iphone|android/i.test(ua) ? 'Phone' : 'Desktop';
  return { b, os, dv };
}

/* ---------- one day, added up ---------- */

type Counts = Record<string, number>;
export interface Day {
  day: string;
  views: number;
  /** Different visitors that day (each day counted on its own: nobody is followed from one day to the next). */
  visitors: number;
  /** Views with at least 10 s of engaged time. */
  engaged: number;
  /** Total engaged seconds, for the average. */
  time: number;
  /** Engaged seconds in buckets, for the median and the shape. */
  timeB: Counts;
  scroll: Counts; section: Counts; still: Counts; out: Counts; moment: Counts;
  ref: Counts; utm: Counts; country: Counts; browser: Counts; os: Counts; device: Counts; lang: Counts;
  width: Counts; theme: Counts; hour: Counts; weekday: Counts; path: Counts; notfound: Counts; load: Counts;
  sound: number;
}

export const TIME_BUCKETS: [number, string][] = [[10, '0-9 s'], [30, '10-29 s'], [60, '30-59 s'], [180, '1-3 min'], [600, '3-10 min'], [Infinity, '10+ min']];
export const LOAD_BUCKETS: [number, string][] = [[1000, 'under 1 s'], [2000, '1-2 s'], [4000, '2-4 s'], [Infinity, 'over 4 s']];
const bucket = (n: number, bs: [number, string][]): string => bs.find(([hi]) => n < hi)![1];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const emptyDay = (day: string): Day => ({
  day, views: 0, visitors: 0, engaged: 0, time: 0, timeB: {}, scroll: {}, section: {}, still: {}, out: {}, moment: {},
  ref: {}, utm: {}, country: {}, browser: {}, os: {}, device: {}, lang: {}, width: {}, theme: {}, hour: {}, weekday: {},
  path: {}, notfound: {}, load: {}, sound: 0,
});

const bump = (c: Counts, k: string, n = 1): void => { if (k) c[k] = (c[k] ?? 0) + n; };

/** Adds the visits of one day together. */
export function sumDay(day: string, visits: Visit[]): Day {
  const d = emptyDay(day);
  const people = new Set<string>();
  for (const v of visits) {
    d.views++;
    people.add(v.u || v.id);
    if (v.s >= 10) d.engaged++;
    d.time += v.s;
    bump(d.timeB, bucket(v.s, TIME_BUCKETS));
    bump(d.scroll, String(v.sc >= 90 ? 100 : Math.floor(v.sc / 25) * 25));
    for (const s of v.sec) bump(d.section, s);
    for (const s of v.st) bump(d.still, s);
    for (const o of v.o) bump(d.out, o);
    for (const m of v.fm) bump(d.moment, m);
    bump(d.ref, v.r || '(direct)');
    if (v.us || v.um || v.uc) bump(d.utm, [v.us || '-', v.um || '-', v.uc || '-'].join(' / '));
    bump(d.country, v.c || '??');
    bump(d.browser, v.b); bump(d.os, v.os); bump(d.device, v.dv);
    bump(d.lang, v.l || '??'); bump(d.width, v.w); bump(d.theme, v.dk ? 'dark' : 'light');
    bump(d.hour, String(v.h).padStart(2, '0')); bump(d.weekday, WEEKDAYS[v.wd]);
    bump(d.path, v.p);
    if (v.nf) bump(d.notfound, v.nf);
    if (v.ld) bump(d.load, bucket(v.ld, LOAD_BUCKETS));
    if (v.snd) d.sound++;
  }
  d.visitors = people.size;
  return trim(d);
}

/** Adds a late visit into a day already put away (its visitor may be counted twice: a small price). */
export function mergeDays(a: Day, b: Day): Day {
  const out = emptyDay(a.day);
  for (const k of Object.keys(out) as (keyof Day)[]) {
    if (k === 'day') continue;
    const x = a[k] as unknown, y = b[k] as unknown;
    if (typeof x === 'number' || typeof y === 'number') (out as any)[k] = ((x as number) ?? 0) + ((y as number) ?? 0);
    else { const c: Counts = { ...(x as Counts ?? {}) }; for (const [kk, n] of Object.entries(y as Counts ?? {})) bump(c, kk, n); (out as any)[k] = c; }
  }
  return trim(out);
}

/** Keeps a day small: the long tail of rare paths or referrers is folded into "(other)". */
function trim(d: Day, most = 150): Day {
  for (const [k, c] of Object.entries(d)) {
    if (!c || typeof c !== 'object') continue;
    const e = Object.entries(c as Counts).sort((a, b) => b[1] - a[1]);
    if (e.length <= most) continue;
    const kept = Object.fromEntries(e.slice(0, most));
    kept['(other)'] = (kept['(other)'] ?? 0) + e.slice(most).reduce((a, [, n]) => a + n, 0);
    (d as any)[k] = kept;
  }
  return d;
}
