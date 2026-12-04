import { NextResponse } from "next/server";
import {
  markPaymentPaid,
  verifyFlutterwaveTransaction,
} from "@/lib/payments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const expected =
    process.env.FLUTTERWAVE_WEBHOOK_HASH ?? process.env.FLW_WEBHOOK_HASH;
  if (!expected || request.headers.get("verif-hash") !== expected) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  try {
    const event = (await request.json()) as {
      event?: string;
      data?: { id?: number; status?: string; tx_ref?: string };
    };
    const data = event.data;

    if (
      event.event === "charge.completed" &&
      data?.status === "successful" &&
      data.id
    ) {
      const verified = await verifyFlutterwaveTransaction(String(data.id));
      if (verified.successful && verified.reference) {
        await markPaymentPaid({
          provider: "FLUTTERWAVE",
          providerReference: verified.reference,
          providerTransactionId: verified.transactionId,
          amountMinor: verified.amountMinor,
          currency: verified.currency,
          metadata: verified,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Flutterwave webhook failed.", error);
    return NextResponse.json({ error: "Webhook failed." }, { status: 500 });
  }
}
