/* Sends practice to /api/practice from the browser. A save that doesn't get through (a dropped mobile
   connection, a server hiccup) is retried automatically; the same client_id means it is never saved twice. */

export type SaveResult = { ok: true; id: string } | { ok: false; error: string; signedOut?: boolean };

const OFFLINE = "You seem to be offline. Your practice is still here: press Save again when you're connected.";
const UNREACHABLE = "Couldn't reach the academy's server. Your practice is still here: press Save again in a moment. It won't be saved twice.";

export const newClientId = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)));

export async function sendPractice(body: Record<string, unknown>, tries = 3): Promise<SaveResult> {
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, 800 * 2 ** (i - 1)));
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, error: OFFLINE };
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
      const res = await fetch("/api/practice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal, credentials: "same-origin", cache: "no-store" })
        .finally(() => clearTimeout(timer));
      const json = await res.json().catch(() => null) as SaveResult | null;
      if (json && typeof json.ok === "boolean") {
        // A database hiccup is worth another try; a refusal (signed out, a check failed) is not
        if (json.ok || res.status < 500 || i === tries - 1) return json;
        continue;
      }
      if (i === tries - 1) return { ok: false, error: UNREACHABLE };
    } catch {
      if (i === tries - 1) return { ok: false, error: UNREACHABLE };
    }
  }
  return { ok: false, error: UNREACHABLE };
}
