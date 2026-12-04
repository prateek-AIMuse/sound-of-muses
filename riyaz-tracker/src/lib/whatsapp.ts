/* WhatsApp messages through Meta's WhatsApp Cloud API. Business messages must use templates approved by
   Meta, so the wording lives in WhatsApp Manager; we fill in the blanks. See /admin/messages for setup.

   Template "riyaz_assignment" (Utility, English), body:
     Namaste {{1}}! Your teacher has set new riyaz for you: {{2}}. See it on Riyaz Tracker at {{3}} and happy practising!
   Template "riyaz_week_reminder" (Utility, English), body:
     Namaste {{1}}, the riyaz week ends tomorrow. So far this week: {{2}}. A little practice today and tomorrow can still earn your stars. Open Riyaz Tracker at {{3}} to start. */

export const TEMPLATE_TEXT = {
  assignment: "Namaste {{1}}! Your teacher has set new riyaz for you: {{2}}. See it on Riyaz Tracker at {{3}} and happy practising!",
  reminder: "Namaste {{1}}, the riyaz week ends tomorrow. So far this week: {{2}}. A little practice today and tomorrow can still earn your stars. Open Riyaz Tracker at {{3}} to start.",
} as const;
export type MessageKind = keyof typeof TEMPLATE_TEXT;

export const waConfig = () => ({
  token: process.env.WHATSAPP_TOKEN ?? "",
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? "",
  apiBase: (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com/v23.0").replace(/\/$/, ""),
  templates: {
    assignment: process.env.WHATSAPP_TEMPLATE_ASSIGNMENT ?? "riyaz_assignment",
    reminder: process.env.WHATSAPP_TEMPLATE_REMINDER ?? "riyaz_week_reminder",
  } as Record<MessageKind, string>,
  language: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? "en",
  siteUrl: (process.env.SITE_URL ?? "https://riyaz-tracker.soundofmuses.workers.dev").replace(/\/$/, ""),
});
export const waConfigured = () => { const c = waConfig(); return Boolean(c.token && c.phoneNumberId); };

/* A phone number as WhatsApp wants it: country code and digits, no +. A 10-digit number is taken to be
   Indian. Returns null when it can't be a mobile number. */
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const raw = phone.trim();
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return d.length >= 8 && d.length <= 15 ? d : null;
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  else if (d.length === 10) d = "91" + d;
  if (d.startsWith("91") && d.length !== 12) return null;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/* Template values can't hold line breaks, tabs or long runs of spaces */
export const cleanParam = (s: string, max = 600) => {
  const t = s.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
export const firstName = (full: string) => full.replace(/\s*\(demo\)\s*$/i, "").trim().split(/\s+/)[0] || "there";

/* Several changes for one student become one message: "a new goal: 15 min every day (7 Dec – 13 Dec);
   and your practice plan: Om Riyaaz, 7 Notes and 3 more" */
export function mergeSummaries(list: string[]): string {
  const unique = [...new Set(list.map((s) => s.trim()).filter(Boolean))];
  if (unique.length <= 1) return unique[0] ?? "new riyaz";
  return `${unique.slice(0, -1).join("; ")}; and ${unique[unique.length - 1]}`;
}

/* "Om Riyaaz, 7 Notes, Alankars and 2 more" */
export function listSome(names: string[], shown = 4): string {
  if (names.length <= shown) return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? "";
  return `${names.slice(0, shown).join(", ")} and ${names.length - shown} more`;
}

/* "2 of 3 practice days and 30 of 45 minutes" */
export const weekSoFar = (days: number, targetDays: number, minutes: number, targetMinutes: number) =>
  `${days >= targetDays ? `${days} practice days, target met,` : `${days} of ${targetDays} practice day${targetDays === 1 ? "" : "s"}`} and ${minutes >= targetMinutes ? `${minutes} minutes, target met` : `${minutes} of ${targetMinutes} minutes`}`;

/* Saturday from 6 pm, India time: the end-of-week reminder goes out */
export function reminderDue(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const day = parts.find((p) => p.type === "weekday")?.value, hour = Number(parts.find((p) => p.type === "hour")?.value);
  return day === "Sat" && hour >= 18;
}

export type SendResult = { ok: true; id: string } | { ok: false; error: string; permanent?: boolean };

/* One template message */
export async function sendTemplate(to: string, kind: MessageKind, params: string[]): Promise<SendResult> {
  const c = waConfig();
  if (!c.token || !c.phoneNumberId) return { ok: false, error: "WhatsApp isn't set up yet." };
  try {
    const res = await fetch(`${c.apiBase}/${c.phoneNumberId}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${c.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to, type: "template",
        template: { name: c.templates[kind], language: { code: c.language }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: cleanParam(text) })) }] },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json().catch(() => null) as { messages?: { id: string }[]; error?: { message?: string; code?: number; error_data?: { details?: string } } } | null;
    if (res.ok && json?.messages?.[0]?.id) return { ok: true, id: json.messages[0].id };
    const e = json?.error;
    return { ok: false, error: explainWaError(e?.code, e?.error_data?.details ?? e?.message ?? `HTTP ${res.status}`), permanent: res.status >= 400 && res.status < 500 && res.status !== 429 };
  } catch (err) {
    const cause = err instanceof Error && err.cause instanceof Error ? ` (${(err.cause as Error & { code?: string }).code ?? err.cause.message})` : "";
    return { ok: false, error: `Couldn't reach WhatsApp: ${err instanceof Error ? err.message : String(err)}${cause}` };
  }
}

/* Meta's error codes, in words a teacher can act on */
export function explainWaError(code: number | undefined, detail: string): string {
  const say = (s: string) => `${s} (WhatsApp error ${code}: ${detail})`.slice(0, 480);
  switch (code) {
    case 190: return say("The WhatsApp access token has expired or is wrong. Make a new permanent token and update WHATSAPP_TOKEN.");
    case 131026: return say("This number isn't on WhatsApp, or can't receive messages.");
    case 132001: return say("The message template doesn't exist or isn't approved yet in WhatsApp Manager.");
    case 132000: return say("The template's blanks don't match. Check the template text matches the one on the Messages page.");
    case 131047: return say("WhatsApp only allows approved templates here.");
    case 131042: return say("Payment problem: add or check the payment method in Meta Business settings.");
    case 130429: case 131056: return say("Sending too fast; it will be tried again.");
    case 133010: return say("The sending phone number isn't registered with the WhatsApp Cloud API yet.");
    default: return code ? say("WhatsApp refused the message.") : detail.slice(0, 480);
  }
}
