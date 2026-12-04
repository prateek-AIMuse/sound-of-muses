/* The Worker's entry point: the Next.js app built by OpenNext, plus a schedule (see "triggers" in
   wrangler.jsonc) that sends WhatsApp messages every 15 minutes through /api/cron/messages. */
// @ts-ignore: built by `opennextjs-cloudflare build`
import { default as app } from "./.open-next/worker.js";

type Env = { SUPABASE_SERVICE_ROLE_KEY?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

export default {
  fetch: app.fetch,
  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    const req = new Request("https://riyaz-tracker.internal/api/cron/messages", { method: "POST", headers: { "x-cron-key": env.SUPABASE_SERVICE_ROLE_KEY ?? "" } });
    ctx.waitUntil(app.fetch(req, env, ctx).then(async (r: Response) => { if (!r.ok) console.error("messaging run failed", r.status, await r.text()); }));
  },
};
