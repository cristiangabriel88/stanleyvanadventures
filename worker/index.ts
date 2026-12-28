// The Cloudflare Worker. It only runs for /api/* (wrangler.jsonc, run_worker_first): every page, photo and
// font is served by Cloudflare straight from dist/ without it, with the headers in site/_headers.
import type { Env } from './db';
import { hit } from './hit';
import { stats } from './stats';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    try {
      if (pathname === '/api/hit') return await hit(req, env);
      if (pathname === '/api/stats') return await stats(req, env);
    } catch (e) {
      console.error(e);
      return new Response(null, { status: 500 });
    }
    return env.ASSETS.fetch(req);
  },
};
