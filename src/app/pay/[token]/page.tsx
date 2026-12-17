import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { isProviderConfigured, isProviderSupported, PAYMENT_PROVIDERS, providerLabel } from "@/lib/payments";
import { startPaymentLinkCheckout } from "@/lib/payment-actions";

export const metadata: Metadata = { title: "Pay invoice" };

export default async function PublicPayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ payment?: string; cancelled?: string; error?: string }> }) {
  const { token } = await params;
  const q = await searchParams;
  const link = await db.paymentLink.findUnique({
    where: { token },
    include: {
      submission: { include: { journal: { select: { name: true, slug: true } } } },
      batch: { include: { journal: { select: { name: true, slug: true } }, _count: { select: { submissions: true } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
  if (!link) notFound();

  const journalName = link.submission?.journal.name ?? (link as any).batch?.journal.name ?? "Journal";
  const title = link.submission ? link.submission.title : `Bulk manuscript submission (${(link as any).batch?._count?.submissions ?? 0} manuscripts)`;
  const reference = link.submission?.referenceCode ?? (link as any).batch?.institutionName ?? "Batch invoice";
  const paid = link.status === "PAID" || link.payments.some((p) => p.status === "PAID");
  const expired = link.expiresAt ? link.expiresAt < new Date() : false;
  const active = link.status === "ACTIVE" && !paid && !expired;
  const providers = PAYMENT_PROVIDERS.map((provider) => ({
    provider,
    label: providerLabel(provider),
    supported: isProviderSupported(provider, link.currency),
    configured: isProviderConfigured(provider),
  })).filter((p) => p.supported && p.configured);

  async function payAction(formData: FormData) {
    "use server";
    const result = await startPaymentLinkCheckout(formData);
    if (result?.ok && result.checkoutUrl) {
      const { redirect } = await import("next/navigation");
      redirect(result.checkoutUrl);
    }
    const { redirect } = await import("next/navigation");
    redirect(`/pay/${token}?error=${encodeURIComponent(result?.error ?? "Payment could not be started.")}`);
  }

  return (
    <main style={{ maxWidth: 760, margin: "40px auto", padding: "0 20px", fontFamily: "system-ui, sans-serif" }}>
      <p style={{ letterSpacing: ".08em", fontSize: 12, color: "#666" }}>INTEGRIS JOURNALS · SECURE PAYMENT</p>
      <h1 style={{ marginBottom: 8 }}>{journalName}</h1>
      <p style={{ color: "#444" }}>{link.submission ? "Manuscript" : "Invoice for"}: <b>{title}</b> ({reference})</p>

      {q.payment === "success" ? <p style={{ background: "#ecfdf3", padding: 12, border: "1px solid #b7ebc6" }}>Payment received. Thank you.</p> : null}
      {q.payment === "cancelled" || q.cancelled ? <p style={{ background: "#fff8e6", padding: 12, border: "1px solid #f2d98a" }}>Payment was cancelled.</p> : null}
      {q.payment === "failed" || q.error ? <p style={{ background: "#fdecea", padding: 12, border: "1px solid #f5c2c0" }}>{q.error || "Payment could not be confirmed."}</p> : null}

      <section style={{ border: "1px solid #ddd", padding: 20, marginTop: 20 }}>
        <h2 style={{ marginTop: 0 }}>Amount due</h2>
        <p style={{ fontSize: 32, margin: "8px 0" }}>{formatMoney(link.amount, link.currency)}</p>
        {link.description ? <p>{link.description}</p> : null}
        {paid ? <p><b>This invoice is paid.</b></p> : null}
        {expired ? <p><b>This payment link has expired.</b> Please contact the editorial office.</p> : null}
        {link.status === "REVOKED" ? <p><b>This payment link has been revoked.</b> Please contact the editorial office.</p> : null}

        {active ? (
          <form action={payAction} style={{ marginTop: 16 }}>
            <input type="hidden" name="token" value={link.token} />
            <label style={{ display: "block", marginBottom: 10 }}>Your name<br /><input name="payerName" defaultValue={link.payerName} style={{ width: "100%", padding: 10 }} /></label>
            <label style={{ display: "block", marginBottom: 10 }}>Your email<br /><input name="payerEmail" type="email" required defaultValue={link.payerEmail} style={{ width: "100%", padding: 10 }} /></label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
              {providers.length ? providers.map((p) => (
                <button key={p.provider} name="provider" value={p.provider} type="submit" style={{ padding: "12px 18px", cursor: "pointer" }}>
                  Pay with {p.label}
                </button>
              )) : <p>No online payment provider is currently configured for {link.currency}. Please contact the editorial office.</p>}
            </div>
            <p style={{ fontSize: 12, color: "#666", marginTop: 12 }}>You will be redirected to the selected provider's secure checkout.</p>
          </form>
        ) : null}
      </section>
    </main>
  );
}
