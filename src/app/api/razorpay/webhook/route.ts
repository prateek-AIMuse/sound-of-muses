import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyWebhook } from "@/lib/razorpay";

/* Razorpay webhook (Dashboard → Webhooks): subscribe to payment_link.paid, payment_link.expired and payment_link.cancelled */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifyWebhook(raw, request.headers.get("x-razorpay-signature") ?? "")) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  const event = JSON.parse(raw);
  const link = event?.payload?.payment_link?.entity;
  if (!link?.id) return NextResponse.json({ ok: true });

  const admin = createAdminClient();
  if (event.event === "payment_link.paid") {
    await admin.from("payments")
      .update({ status: "paid", razorpay_payment_id: event.payload?.payment?.entity?.id ?? null, paid_at: new Date().toISOString() })
      .eq("razorpay_link_id", link.id).neq("status", "paid");
  } else if (event.event === "payment_link.expired" || event.event === "payment_link.cancelled") {
    await admin.from("payments")
      .update({ status: event.event === "payment_link.expired" ? "expired" : "cancelled" })
      .eq("razorpay_link_id", link.id).eq("status", "created");
  }
  return NextResponse.json({ ok: true });
}
