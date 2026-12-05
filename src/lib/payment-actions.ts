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
      OR: [
        { submittedById: user.id },
        { authors: { some: { userId: user.id } } },
      ],
    },
    include: {
      journal: true,
      payments: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!submission) {
    return { ok: false, error: "Submission not found." };
  }

  if (!submission.journal.apcAmount) {
    return { ok: false, error: "This journal does not have a fee configured." };
  }

  if (!["COPYEDITING", "PRODUCTION"].includes(submission.status)) {
    return {
      ok: false,
      error:
        "Payment becomes available after the editors accept your manuscript.",
    };
  }

  const paid = submission.payments.find(
    (payment) => payment.status === "PAID",
  );
  if (paid) {
    return {
      ok: false,
      error: "This article processing charge has already been paid.",
    };
  }

  const currency = submission.journal.apcCurrency.toUpperCase();
  if (!isProviderSupported(providerValue, currency)) {
    return {
      ok: false,
      error: `${providerLabel(providerValue)} does not support payments in ${currency}. Choose another provider.`,
    };
  }

  if (!isProviderConfigured(providerValue)) {
    return {
      ok: false,
      error: `${providerLabel(providerValue)} is not available yet. Contact the editorial office.`,
    };
  }

  const pending = submission.payments.find(
    (payment) =>
      payment.provider === providerValue &&
      ["INITIATED", "PROCESSING"].includes(payment.status) &&
      payment.checkoutUrl,
  );
  if (pending?.checkoutUrl) {
    return { ok: true, checkoutUrl: pending.checkoutUrl };
  }

  const reference = `ISP-${crypto.randomUUID()
    .replaceAll("-", "")
    .slice(0, 16)
    .toUpperCase()}`;
  const payment = await db.payment.create({
    data: {
      journalId: submission.journalId,
      submissionId: submission.id,
      userId: user.id,
      provider: providerValue,
      providerReference: reference,
      amount: submission.journal.apcAmount,
      currency,
      status: "INITIATED",
      payerEmail: user.email,
      payerName: user.name,
    },
  });

  const publisherUrl = (await getPublisherUrl()).replace(/\/$/, "");
  const baseUrl =
    publisherUrl === "" ? "" : publisherUrl === "/" ? "" : publisherUrl;
  const root =
    baseUrl ||
    (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "").replace(
      /\/$/,
      "",
    );

  try {
    const checkout = await createProviderCheckout({
      provider: providerValue,
      reference,
      amount: payment.amount,
      currency: payment.currency,
      payerEmail: user.email,
      payerName: user.name,
      journalName: submission.journal.name,
      submissionTitle: submission.title,
      callbackUrl: `${root}/api/payments/${providerValue.toLowerCase()}/callback`,
      cancelUrl: `${root}/author/submissions/${submission.id}/pay?cancelled=1`,
    });

    await db.payment.update({
      where: { id: payment.id },
      data: {
        checkoutUrl: checkout.url,
        providerTransactionId: checkout.providerTransactionId,
        status: "PROCESSING",
      },
    });

    revalidatePath("/author");
    revalidatePath(`/author/submissions/${submission.id}`);
    revalidatePath(`/author/submissions/${submission.id}/pay`);

    return { ok: true, checkoutUrl: checkout.url };
  } catch (error) {
    if (error instanceof Error) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", failureReason: error.message },
      });
    }

    return { ok: false, error: "Payment could not be started." };
  }
}
