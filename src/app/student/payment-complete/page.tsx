import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyCallback } from "@/lib/razorpay";
import { PortalHeader } from "@/components/portal-header";

export const metadata: Metadata = { title: "Payment | Sound of Muses Academy" };

type Params = {
  razorpay_payment_id?: string;
  razorpay_payment_link_id?: string;
  razorpay_payment_link_reference_id?: string;
  razorpay_payment_link_status?: string;
  razorpay_signature?: string;
};

/* Razorpay sends the student back here. The signature proves the result came from Razorpay;
   the webhook records the same payment independently in case the student closes the tab. */
export default async function PaymentComplete({ searchParams }: { searchParams: Promise<Params> }) {
  const profile = await requireRole("student", "/student");
  const q = await searchParams;
  const p = {
    linkId: q.razorpay_payment_link_id ?? "",
    referenceId: q.razorpay_payment_link_reference_id ?? "",
    status: q.razorpay_payment_link_status ?? "",
    paymentId: q.razorpay_payment_id ?? "",
    signature: q.razorpay_signature ?? "",
  };
  const valid = Boolean(p.linkId && p.signature) && verifyCallback(p);
  const paid = valid && p.status === "paid";

  if (paid) {
    await createAdminClient().from("payments")
      .update({ status: "paid", razorpay_payment_id: p.paymentId, paid_at: new Date().toISOString() })
      .eq("id", p.referenceId).eq("razorpay_link_id", p.linkId).eq("user_id", profile.id).neq("status", "paid");
  }

  return (
    <div className="portal">
      <PortalHeader profile={profile} />
      <main className="portal-wrap stack">
        <p className="eyebrow">Payment</p>
        <h1>{paid ? "Payment received. Thank you!" : "Your payment didn't go through"}</h1>
        <p className="lede">
          {paid
            ? "Razorpay has emailed your receipt. We'll be in touch with your class schedule."
            : "No money was taken. You can try again from your student space, or email info@soundofmusesacademy.com if it keeps failing."}
        </p>
        <p><Link className="btn" href="/student">Back to your student space</Link></p>
      </main>
    </div>
  );
}
