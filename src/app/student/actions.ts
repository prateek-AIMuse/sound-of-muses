"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { razorpayConfigured } from "@/lib/env";
import { programById } from "@/lib/pricing";
import { createPaymentLink } from "@/lib/razorpay";

/* Creates (or reuses) a Razorpay payment link in the student's regional currency and sends them to it.
   The price and currency come from the stored region on the server, never from the form. */
export async function startPayment(form: FormData) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "student") redirect("/login?next=/student");
  const program = programById(String(form.get("program") ?? ""));
  if (!program || !profile.region) redirect("/student?pay=error");
  if (!razorpayConfigured()) redirect("/student?pay=unavailable");

  const { currency, amount } = program.price[profile.region];
  const amountMinor = amount * 100;
  const admin = createAdminClient();

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: open } = await admin.from("payments").select("short_url")
    .eq("user_id", profile.id).eq("program", program.id).eq("currency", currency).eq("amount", amountMinor)
    .eq("status", "created").gte("created_at", since).not("short_url", "is", null)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (open?.short_url) redirect(open.short_url);

  const { data: row, error } = await admin.from("payments")
    .insert({ user_id: profile.id, program: program.id, region: profile.region, currency, amount: amountMinor })
    .select("id").single();
  if (error || !row) redirect("/student?pay=error");

  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  let shortUrl: string;
  try {
    const link = await createPaymentLink({
      amountMinor, currency,
      description: `${program.name} (${program.billing})`,
      referenceId: row.id,
      customer: { name: profile.full_name, email: profile.email },
      notes: { user_id: profile.id, program: program.id, region: profile.region },
      callbackUrl: `${origin}/student/payment-complete`,
    });
    await admin.from("payments").update({ razorpay_link_id: link.id, short_url: link.short_url }).eq("id", row.id);
    shortUrl = link.short_url;
  } catch {
    await admin.from("payments").update({ status: "cancelled" }).eq("id", row.id);
    redirect("/student?pay=error");
  }
  redirect(shortUrl);
}
