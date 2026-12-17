"use server";

import { revalidatePath } from "next/cache";
import type { PaymentProvider } from "@prisma/client";
import { requireAccount } from "./auth";
import { db } from "./db";
import {
  PAYMENT_PROVIDERS,
  createProviderCheckout,
  isProviderConfigured,
  isProviderSupported,
  providerLabel,
} from "./payments";
import { getPublisherUrl } from "./site";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

async function resolveRootUrl() {
  const publisherUrl = (await getPublisherUrl()).replace(/\/$/, "");
  const baseUrl = publisherUrl === "" ? "" : publisherUrl === "/" ? "" : publisherUrl;
  return baseUrl || (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "").replace(/\/$/, "");
}

async function startCheckoutFor(input: {
  submissionId?: string | null;
  batchId?: string | null;
  journalId: string;
  journalName: string;
  submissionTitle: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  payerEmail: string;
  payerName: string;
  userId?: string | null;
  paymentLinkId?: string | null;
  cancelUrl: string;
  successPath: string;
}) {
  const reference = `ISP-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  const payment = await db.payment.create({
    data: {
      journalId: input.journalId,
      submissionId: input.submissionId ?? null,
      batchId: input.batchId ?? null,
      paymentLinkId: input.paymentLinkId ?? null,
      userId: input.userId ?? null,
      provider: input.provider,
      providerReference: reference,
      amount: input.amount,
      currency: input.currency.toUpperCase(),
      status: "INITIATED",
      payerEmail: input.payerEmail,
      payerName: input.payerName,
      metadata: input.paymentLinkId ? JSON.stringify({ paymentLinkId: input.paymentLinkId, successPath: input.successPath }) : "{}",
    },
  });

  const root = await resolveRootUrl();
  try {
    const checkout = await createProviderCheckout({
      provider: input.provider,
      reference,
      amount: payment.amount,
      currency: payment.currency,
      payerEmail: input.payerEmail,
      payerName: input.payerName,
      journalName: input.journalName,
      submissionTitle: input.submissionTitle,
      callbackUrl: `${root}/api/payments/${input.provider.toLowerCase()}/callback`,
      cancelUrl: input.cancelUrl,
    });

    await db.payment.update({
      where: { id: payment.id },
      data: { checkoutUrl: checkout.url, providerTransactionId: checkout.providerTransactionId, status: "PROCESSING" },
    });

    revalidatePath("/author");
    if (input.submissionId) revalidatePath(`/author/submissions/${input.submissionId}`);
    revalidatePath("/admin/payments");
    return { ok: true as const, checkoutUrl: checkout.url };
  } catch (error) {
    const msg =
      error instanceof Error && error.message.trim()
        ? error.message.trim().slice(0, 500)
        : "Payment could not be started.";
    await db.payment
      .update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: msg } })
      .catch(() => undefined);
    return { ok: false as const, error: msg };
  }
}

export async function startPayment(formData: FormData) {
  const user = await requireAccount();
  const submissionId = text(formData, "submissionId");
  const providerValue = text(formData, "provider") as PaymentProvider;

  if (!PAYMENT_PROVIDERS.includes(providerValue)) {
    return { ok: false, error: "Choose a valid payment provider." };
  }

  const submission = await db.submission.findFirst({
    where: {
      id: submissionId,
      OR: [{ submittedById: user.id }, { authors: { some: { userId: user.id } } }],
    },
    include: { journal: true, payments: { orderBy: { createdAt: "desc" } } },
  });

  if (!submission) return { ok: false, error: "Submission not found." };
  if (!submission.journal.apcAmount) return { ok: false, error: "This journal does not have a fee configured." };
  if (!["COPYEDITING", "PRODUCTION"].includes(submission.status)) {
    return { ok: false, error: "Payment becomes available after the editors accept your manuscript." };
  }

  const paid = submission.payments.find((payment) => payment.status === "PAID");
  if (paid) return { ok: false, error: "This article processing charge has already been paid." };

  const currency = submission.journal.apcCurrency.toUpperCase();
  if (!isProviderSupported(providerValue, currency)) {
    return { ok: false, error: `${providerLabel(providerValue)} does not support payments in ${currency}. Choose another provider.` };
  }
  if (!isProviderConfigured(providerValue)) {
    return { ok: false, error: `${providerLabel(providerValue)} is not available yet. Contact the editorial office.` };
  }

  const pending = submission.payments.find(
    (payment) => payment.provider === providerValue && ["INITIATED", "PROCESSING"].includes(payment.status) && payment.checkoutUrl && !payment.paymentLinkId,
  );
  if (pending?.checkoutUrl) return { ok: true, checkoutUrl: pending.checkoutUrl };

  const root = await resolveRootUrl();
  return startCheckoutFor({
    submissionId: submission.id,
    journalId: submission.journalId,
    journalName: submission.journal.name,
    submissionTitle: submission.title,
    amount: submission.journal.apcAmount,
    currency,
    provider: providerValue,
    payerEmail: user.email,
    payerName: user.name,
    userId: user.id,
    cancelUrl: `${root}/author/submissions/${submission.id}/pay?cancelled=1`,
    successPath: `/author/submissions/${submission.id}?payment=success`,
  });
}

export async function startPaymentLinkCheckout(formData: FormData) {
  const token = text(formData, "token");
  const providerValue = text(formData, "provider") as PaymentProvider;
  const payerEmail = text(formData, "payerEmail").toLowerCase();
  const payerName = text(formData, "payerName") || payerEmail || "Payer";

  if (!PAYMENT_PROVIDERS.includes(providerValue)) return { ok: false, error: "Choose a valid payment provider." };
  if (!token) return { ok: false, error: "Payment link is invalid." };
  if (!payerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) return { ok: false, error: "Enter a valid payer email address." };

  const link = await db.paymentLink.findUnique({
    where: { token },
    include: {
      submission: { include: { journal: true, payments: { where: { status: "PAID" }, take: 1 } } },
      batch: { include: { journal: true, _count: { select: { submissions: true } } } },
    },
  });
  if (!link) return { ok: false, error: "Payment link not found." };
  if (link.status !== "ACTIVE") return { ok: false, error: "This payment link is no longer active." };
  if (link.expiresAt && link.expiresAt < new Date()) return { ok: false, error: "This payment link has expired." };
  if (link.paidAt) return { ok: false, error: "This payment has already been received." };
  if (link.submission && link.submission.payments.length > 0) return { ok: false, error: "This payment has already been received." };

  const currency = link.currency.toUpperCase();
  if (!isProviderSupported(providerValue, currency)) {
    return { ok: false, error: `${providerLabel(providerValue)} does not support payments in ${currency}. Choose another provider.` };
  }
  if (!isProviderConfigured(providerValue)) {
    return { ok: false, error: `${providerLabel(providerValue)} is not available yet. Contact the editorial office.` };
  }

  const pending = await db.payment.findFirst({
    where: { paymentLinkId: link.id, provider: providerValue, status: { in: ["INITIATED", "PROCESSING"] }, checkoutUrl: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (pending?.checkoutUrl) return { ok: true, checkoutUrl: pending.checkoutUrl };

  const root = await resolveRootUrl();
  const journal = link.submission?.journal ?? link.batch?.journal;
  const title = link.submission?.title ?? `Bulk submission - ${link.batch?.institutionName ?? "Institution"} (${link.batch?._count.submissions ?? 0} manuscripts)`;
  if (!journal) return { ok: false, error: "Payment link is misconfigured." };

  return startCheckoutFor({
    submissionId: link.submissionId ?? null,
    batchId: link.batchId ?? null,
    journalId: link.journalId,
    journalName: journal.name,
    submissionTitle: title,
    amount: link.amount,
    currency,
    provider: providerValue,
    payerEmail,
    payerName,
    paymentLinkId: link.id,
    cancelUrl: `${root}/pay/${link.token}?cancelled=1`,
    successPath: `/pay/${link.token}?payment=success`,
  });
}
