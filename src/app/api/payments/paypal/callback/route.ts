import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  capturePaypalOrder,
  markPaymentFailed,
  markPaymentPaid,
} from "@/lib/payments";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("token");

  if (!orderId) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }

  const payment = await db.payment.findFirst({
    where: { provider: "PAYPAL", providerTransactionId: orderId },
    include: { paymentLink: { select: { token: true } } },
  });
  if (!payment) {
    return NextResponse.redirect(new URL("/author?payment=unknown", request.url));
  }
  const successBase = payment.paymentLink?.token ? `/pay/${payment.paymentLink.token}` : `/author/submissions/${payment.submissionId}`;

  try {
    const captured = await capturePaypalOrder(orderId);
    if (!captured.successful) {
      throw new Error("PayPal did not complete the payment.");
    }
    const paid = await markPaymentPaid({
      provider: "PAYPAL",
      providerReference: payment.providerReference,
      providerTransactionId: orderId,
      amountMinor: captured.amountMinor,
      currency: captured.currency,
      metadata: captured,
    });
    if (!paid) {
      throw new Error("The payment could not be recorded.");
    }
    return NextResponse.redirect(new URL(`${successBase}?payment=success`, request.url));
  } catch (error) {
    console.error("PayPal callback failed.", error);
    if (payment.providerReference) {
      await markPaymentFailed(
        "PAYPAL",
        payment.providerReference,
        error instanceof Error ? error.message : "Payment capture failed.",
      );
    }
    return NextResponse.redirect(new URL(`${successBase}?payment=failed`, request.url));
  }
}
