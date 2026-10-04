import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/* Razorpay Payment Links: https://razorpay.com/docs/api/payments/payment-links/ */

type LinkInput = {
  amountMinor: number;           // paise or cents
  currency: "INR" | "USD";
  description: string;
  referenceId: string;           // our payments.id
  customer: { name?: string | null; email: string };
  notes: Record<string, string>;
  callbackUrl: string;
};

export async function createPaymentLink(input: LinkInput): Promise<{ id: string; short_url: string }> {
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amountMinor,
      currency: input.currency,
      description: input.description,
      reference_id: input.referenceId,
      customer: { name: input.customer.name ?? undefined, email: input.customer.email },
      notify: { email: true, sms: false },
      reminder_enable: true,
      notes: input.notes,
      callback_url: input.callbackUrl,
      callback_method: "get",
    }),
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.description ?? `Razorpay error ${res.status}`);
  return { id: body.id, short_url: body.short_url };
}

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8"), y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/* Signature Razorpay adds to the callback URL after checkout */
export function verifyCallback(p: { linkId: string; referenceId: string; status: string; paymentId: string; signature: string }) {
  const expected = createHmac("sha256", env.razorpayKeySecret)
    .update(`${p.linkId}|${p.referenceId}|${p.status}|${p.paymentId}`)
    .digest("hex");
  return safeEqualHex(expected, p.signature);
}

/* Signature on webhook deliveries, over the raw request body */
export function verifyWebhook(rawBody: string, signature: string) {
  if (!env.razorpayWebhookSecret) return false;
  const expected = createHmac("sha256", env.razorpayWebhookSecret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
