import { NextResponse } from "next/server";
import {
  capturePaypalOrder,
  markPaymentPaid,
  verifyPaypalWebhook,
} from "@/lib/payments";

export const runtime = "nodejs";

type PaypalEvent = {
  event_type?: string;
  resource?: {
    id?: string;
    amount?: { value?: string; currency_code?: string };
    supplementary_data?: {
      related_ids?: { order_id?: string; capture_id?: string };
    };
  };
};

export async function POST(request: Request) {
  const raw = await request.text();

  try {
    const event = JSON.parse(raw) as PaypalEvent & Record<string, unknown>;
    const valid = await verifyPaypalWebhook(request.headers, event);
    if (!valid) {
      return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
    }

    if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
      const orderId =
        event.resource?.supplementary_data?.related_ids?.order_id;
      const amountMinor = Math.round(
        Number(event.resource?.amount?.value ?? 0) * 100,
      );
      const currency = (
        event.resource?.amount?.currency_code ?? ""
      ).toUpperCase();

      if (orderId) {
        await markPaymentPaid({
          provider: "PAYPAL",
          providerTransactionId: orderId,
          amountMinor,
          currency,
          metadata: event,
        });
      }
    }

    if (event.event_type === "CHECKOUT.ORDER.APPROVED" && event.resource?.id) {
      const captured = await capturePaypalOrder(event.resource.id);
      if (captured.successful) {
        await markPaymentPaid({
          provider: "PAYPAL",
          providerTransactionId: event.resource.id,
          amountMinor: captured.amountMinor,
          currency: captured.currency,
          metadata: captured,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("PayPal webhook failed.", error);
    return NextResponse.json({ error: "Webhook failed." }, { status: 500 });
  }
}
