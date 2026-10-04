import { getCloudflareContext } from "@opennextjs/cloudflare";

/* Works out whether a visitor pays in INR (India) or USD (everywhere else).
   Checked in order: Cloudflare's own geolocation of the request, a country header, an IP lookup, then the
   browser's time zone. The result is stored on the profile at sign-up, and only an admin can change it. */

export type Region = "IN" | "INTL";
export type RegionResult = { country: string | null; region: Region; source: "header" | "ip" | "timezone" | "default" };

const COUNTRY_HEADERS = ["cf-ipcountry", "x-vercel-ip-country", "x-country-code"];
const INDIA_TIME_ZONES = ["Asia/Kolkata", "Asia/Calcutta"];

export const regionFor = (country: string | null): Region => (country === "IN" ? "IN" : "INTL");

function clientIp(h: Headers): string | null {
  const raw = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-client-ip") || h.get("x-real-ip");
  if (!raw) return null;
  /* Some hosts append the port: "203.0.113.7:51234" */
  const ip = raw.includes(".") && raw.includes(":") ? raw.split(":")[0] : raw.replace(/^\[|\]:\d+$/g, "");
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/i.test(ip)) return null;
  return ip;
}

async function lookupCountry(ip: string): Promise<string | null> {
  try {
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      signal: AbortSignal.timeout(2500),
      headers: { "User-Agent": "sound-of-muses-academy" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const code = (await res.text()).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/* On Cloudflare Workers every request carries the visitor's country in request.cf */
function cloudflareCountry(): string | null {
  try {
    const c = (getCloudflareContext().cf as { country?: string } | undefined)?.country?.toUpperCase();
    return c && /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? c : null;
  } catch {
    return null; /* not running on Workers */
  }
}

export async function detectRegion(h: Headers, timeZone?: string | null): Promise<RegionResult> {
  const cf = cloudflareCountry();
  if (cf) return { country: cf, region: regionFor(cf), source: "header" };
  for (const name of COUNTRY_HEADERS) {
    const v = h.get(name)?.toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v) && v !== "XX") return { country: v, region: regionFor(v), source: "header" };
  }
  const ip = clientIp(h);
  if (ip) {
    const country = await lookupCountry(ip);
    if (country) return { country, region: regionFor(country), source: "ip" };
  }
  if (timeZone) {
    const india = INDIA_TIME_ZONES.includes(timeZone);
    return { country: india ? "IN" : null, region: india ? "IN" : "INTL", source: "timezone" };
  }
  return { country: null, region: "INTL", source: "default" };
}
