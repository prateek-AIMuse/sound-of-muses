import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { requireRole } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { detectRegion } from "@/lib/region";
import { CLASSES_PER_PAYMENT, PROGRAMS, REGION_LABEL, formatPrice, programById } from "@/lib/pricing";
import { PortalHeader } from "@/components/portal-header";
import { startPayment } from "./actions";

export const metadata: Metadata = { title: "Student space | Sound of Muses Academy" };

const PAY_NOTICE: Record<string, { cls: string; text: string }> = {
  unavailable: { cls: "notice-error", text: "Online payment isn't switched on yet. Email info@soundofmusesacademy.com and we'll send you a payment link." },
  error: { cls: "notice-error", text: "We couldn't start the payment. Please try again in a minute." },
};

type PaymentRow = { id: string; program: string; currency: "INR" | "USD"; amount: number; status: string; created_at: string; paid_at: string | null; short_url: string | null };

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ pay?: string }> }) {
  let profile = await requireRole("student", "/student");

  /* Accounts created outside the sign-up form have no region yet: work it out once and store it */
  if (!profile.region) {
    const r = await detectRegion(await headers());
    await createAdminClient().from("profiles").update({ country: r.country, region: r.region, region_source: r.source }).eq("id", profile.id);
    profile = { ...profile, country: r.country, region: r.region, region_source: r.source };
  }
  const region = profile.region!;
  const { pay } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.from("payments").select("id, program, currency, amount, status, created_at, paid_at, short_url")
    .order("created_at", { ascending: false }).limit(20);
  const payments = (data ?? []) as PaymentRow[];
  /* Fees are paid in blocks of 4 classes, so students pay again for each new block.
     Count every paid block (not just the recent payments listed below). */
  const { data: paidRows } = await supabase.from("payments").select("program").eq("status", "paid");
  const paidBlocks = new Map<string, number>();
  (paidRows ?? []).forEach((r: { program: string }) => paidBlocks.set(r.program, (paidBlocks.get(r.program) ?? 0) + 1));
  const firstName = profile.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="portal">
      <PortalHeader profile={profile} />
      <main className="portal-wrap stack-lg">
        <section className="hello">
          <p className="eyebrow">Student space</p>
          <h1>Namaste, {firstName}</h1>
          <p className="lede">Choose a programme and pay your fee online. Warm up with the <Link href="/#top">Shruti tanpura</Link> before every practice.</p>
        </section>

        {pay && PAY_NOTICE[pay] && <p className={`notice ${PAY_NOTICE[pay].cls}`} role="alert">{PAY_NOTICE[pay].text}</p>}

        <section className="region-card" aria-label="Your pricing region">
          <div>
            <p className="eyebrow">Your fees are in</p>
            <p className="region-name">{REGION_LABEL[region]}</p>
          </div>
          <p className="muted">
            {region === "IN"
              ? "You registered from India, so your fees are in rupees and you can pay by UPI, card or netbanking."
              : "You registered from outside India, so your fees are in US dollars and you can pay by international card."}{" "}
            Moved country? Email info@soundofmusesacademy.com and we&apos;ll update it.
          </p>
        </section>

        <section className="stack">
          <h2>Programmes and fees</h2>
          <div className="program-grid">
            {PROGRAMS.map((p) => {
              const price = p.price[region];
              const blocks = paidBlocks.get(p.id) ?? 0;
              return (
                <article key={p.id} className="program-card">
                  <p className="tag">{p.level}</p>
                  <h3>{p.name}</h3>
                  <p className="price">{formatPrice(price.amount, price.currency)} <span>{p.billing}</span></p>
                  {blocks > 0 && <p className="status-pill status-paid">{blocks * CLASSES_PER_PAYMENT} classes paid</p>}
                  <form action={startPayment}>
                    <input type="hidden" name="program" value={p.id} />
                    <button className={`btn btn-block${blocks > 0 ? " btn-ghost" : ""}`} type="submit">
                      {blocks > 0 ? `Pay for the next ${CLASSES_PER_PAYMENT} classes` : `Pay ${formatPrice(price.amount, price.currency)}`}
                    </button>
                  </form>
                </article>
              );
            })}
          </div>
          <p className="muted">Each payment covers {CLASSES_PER_PAYMENT} classes. Payments are processed securely by Razorpay, which emails you a receipt.</p>
        </section>

        <section className="stack">
          <h2>Your payments</h2>
          {payments.length === 0 ? (
            <p className="muted">No payments yet. When you pay for a programme it will appear here.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Programme</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{programById(p.program)?.name ?? p.program}</td>
                      <td className="num">{formatPrice(p.amount / 100, p.currency)}</td>
                      <td>
                        <span className={`status-pill status-${p.status}`}>{p.status === "created" ? "Awaiting payment" : p.status[0].toUpperCase() + p.status.slice(1)}</span>
                        {p.status === "created" && p.short_url && <> <a href={p.short_url}>Pay now</a></>}
                      </td>
                      <td className="num">{new Date(p.paid_at ?? p.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
