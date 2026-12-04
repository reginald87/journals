import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { markPaymentPaid, verifyPaystackTransaction } from "@/lib/payments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const signature = request.headers.get("x-paystack-signature");
  if (!secret || !signature) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const raw = await request.text();
  const expected = createHmac("sha512", secret).update(raw).digest("hex");
  const provided = Buffer.from(signature, "utf8");
  const calculated = Buffer.from(expected, "utf8");

  if (
    provided.length !== calculated.length ||
    !timingSafeEqual(provided, calculated)
  ) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  try {
    const event = JSON.parse(raw) as {
      event?: string;
      data?: { reference?: string; status?: string };
    };

    if (event.event === "charge.success" && event.data?.reference) {
      const verified = await verifyPaystackTransaction(event.data.reference);
      if (verified.successful) {
        await markPaymentPaid({
          provider: "PAYSTACK",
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
    console.error("Paystack webhook failed.", error);
    return NextResponse.json({ error: "Webhook failed." }, { status: 500 });
  }
}
