import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runMessaging } from "@/lib/messaging";

/* Called every 15 minutes by the Worker's schedule (custom-worker.ts): sends waiting WhatsApp messages and,
   on Saturday evening, the week's reminders. Only the Worker itself knows the key it sends. */
export async function POST(request: Request) {
  const key = request.headers.get("x-cron-key") ?? "";
  if (!env.supabaseServiceKey || key !== env.supabaseServiceKey) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const result = await runMessaging();
  if (result.sent || result.failed || result.reminders) console.log("messaging run", result);
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
