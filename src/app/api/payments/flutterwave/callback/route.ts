import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  markPaymentFailed,
  markPaymentPaid,
  verifyFlutterwaveTransaction,
} from "@/lib/payments";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("tx_ref");
  const transactionId = url.searchParams.get("transaction_id");

  if (!reference) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }

  const payment = await db.payment.findFirst({
    where: { provider: "FLUTTERWAVE", providerReference: reference },
  });
  if (!payment) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }

  if (url.searchParams.get("status") !== "successful") {
    await markPaymentFailed("FLUTTERWAVE", reference, "Payment was cancelled.");
    return NextResponse.redirect(
      new URL(
        `/author/submissions/${payment.submissionId}?payment=cancelled`,
        request.url,
      ),
    );
  }

  try {
    const verified = await verifyFlutterwaveTransaction(transactionId ?? "");
    if (!verified.successful || verified.reference !== reference) {
      throw new Error("The transaction could not be verified.");
    }
      const paid = await markPaymentPaid({
        provider: "FLUTTERWAVE",
        providerReference: reference,
        providerTransactionId: verified.transactionId,
        amountMinor: verified.amountMinor,
        currency: verified.currency,
        metadata: verified,
      });
      if (!paid) {
        throw new Error("The payment could not be recorded.");
      }
      return NextResponse.redirect(
      new URL(
        `/author/submissions/${payment.submissionId}?payment=success`,
        request.url,
      ),
    );
  } catch (error) {
    console.error("Flutterwave callback failed.", error);
    await markPaymentFailed(
      "FLUTTERWAVE",
      reference,
      error instanceof Error ? error.message : "Payment verification failed.",
    );
    return NextResponse.redirect(
      new URL(
        `/author/submissions/${payment.submissionId}?payment=failed`,
        request.url,
      ),
    );
  }
}
