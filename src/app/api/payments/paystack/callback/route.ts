import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  markPaymentFailed,
  markPaymentPaid,
  verifyPaystackTransaction,
} from "@/lib/payments";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference");

  if (!reference) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }

  const payment = await db.payment.findFirst({
    where: { provider: "PAYSTACK", providerReference: reference },
    include: { paymentLink: { select: { token: true } } },
  });
  if (!payment) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }
  const successBase = payment.paymentLink?.token ? `/pay/${payment.paymentLink.token}` : `/author/submissions/${payment.submissionId}`;

  try {
    const verified = await verifyPaystackTransaction(reference);
    if (!verified.successful) {
      throw new Error("The transaction was not successful.");
    }
      const paid = await markPaymentPaid({
        provider: "PAYSTACK",
        providerReference: reference,
        providerTransactionId: verified.transactionId,
        amountMinor: verified.amountMinor,
        currency: verified.currency,
        metadata: verified,
      });
      if (!paid) {
        throw new Error("The payment could not be recorded.");
      }
      return NextResponse.redirect(new URL(`${successBase}?payment=success`, request.url));
  } catch (error) {
    console.error("Paystack callback failed.", error);
    await markPaymentFailed(
      "PAYSTACK",
      reference,
      error instanceof Error ? error.message : "Payment verification failed.",
    );
    return NextResponse.redirect(new URL(`${successBase}?payment=failed`, request.url));
  }
}
