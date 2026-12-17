import type { PaymentProvider } from "@prisma/client";
import { db } from "./db";
import { notifyPaymentReceived } from "./notifications";
import { formatMoney } from "./money";

export const PAYMENT_PROVIDERS: PaymentProvider[] = [
  "FLUTTERWAVE",
  "PAYPAL",
  "PAYSTACK",
];

export const PAYMENT_CURRENCIES = [
  "USD",
  "NGN",
  "GBP",
  "EUR",
  "GHS",
  "KES",
  "ZAR",
  "CAD",
  "AUD",
];

const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  FLUTTERWAVE: "Flutterwave",
  PAYPAL: "PayPal",
  PAYSTACK: "Paystack",
};

const SUPPORTED_CURRENCIES: Record<PaymentProvider, string[]> = {
  FLUTTERWAVE: ["USD", "NGN", "GBP", "EUR", "GHS", "KES", "ZAR"],
  PAYPAL: ["USD", "GBP", "EUR", "CAD", "AUD"],
  PAYSTACK: ["USD", "NGN", "GHS", "KES", "ZAR"],
};

export class PaymentError extends Error {}

export function providerLabel(provider: PaymentProvider) {
  return PROVIDER_LABELS[provider];
}

export function isProviderConfigured(provider: PaymentProvider) {
  switch (provider) {
    case "FLUTTERWAVE":
      return Boolean(process.env.FLUTTERWAVE_SECRET_KEY);
    case "PAYSTACK":
      return Boolean(process.env.PAYSTACK_SECRET_KEY);
    case "PAYPAL":
      return Boolean(
        process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET,
      );
  }
}

export function isProviderSupported(
  provider: PaymentProvider,
  currency: string,
) {
  return SUPPORTED_CURRENCIES[provider].includes(currency.toUpperCase());
}

function paypalBase() {
  return process.env.PAYPAL_ENV === "live" ||
    process.env.PAYPAL_ENV === "production"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

async function responseJson(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new PaymentError(
      `The payment provider returned an unreadable response (${response.status}).`,
    );
  }
}

function providerError(body: Record<string, unknown>, fallback: string) {
  const message = body.message ?? body.error_description ?? body.error;
  return typeof message === "string" && message ? message : fallback;
}

type CheckoutInput = {
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
  payerEmail: string;
  payerName: string;
  journalName: string;
  submissionTitle: string;
  callbackUrl: string;
  cancelUrl: string;
};

export async function createProviderCheckout(input: CheckoutInput) {
  switch (input.provider) {
    case "FLUTTERWAVE":
      return createFlutterwaveCheckout(input);
    case "PAYSTACK":
      return createPaystackCheckout(input);
    case "PAYPAL":
      return createPaypalCheckout(input);
  }
}

async function createFlutterwaveCheckout(input: CheckoutInput) {
  const secret = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secret) throw new PaymentError("Flutterwave is not configured.");

  const response = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: input.reference,
      amount: (input.amount / 100).toFixed(2),
      currency: input.currency,
      redirect_url: input.callbackUrl,
      customer: { email: input.payerEmail, name: input.payerName },
      customizations: {
        title: input.journalName,
        description: input.submissionTitle.slice(0, 200),
      },
    }),
  });
  const body = await responseJson(response);
  const data = body.data as { link?: string } | undefined;

  if (!response.ok || body.status !== "success" || !data?.link) {
    throw new PaymentError(
      providerError(body, "Flutterwave could not start this payment."),
    );
  }

  return { url: data.link, providerTransactionId: null as string | null };
}

async function createPaystackCheckout(input: CheckoutInput) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new PaymentError("Paystack is not configured.");

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.payerEmail,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: {
        payer_name: input.payerName,
        journal: input.journalName,
        submission: input.submissionTitle.slice(0, 200),
      },
    }),
  });
  const body = await responseJson(response);
  const data = body.data as { authorization_url?: string } | undefined;

  if (!response.ok || body.status !== true || !data?.authorization_url) {
    throw new PaymentError(
      providerError(body, "Paystack could not start this payment."),
    );
  }

  return {
    url: data.authorization_url,
    providerTransactionId: null as string | null,
  };
}

let paypalToken: { value: string; expiresAt: number } | null = null;

async function getPaypalToken() {
  if (paypalToken && paypalToken.expiresAt > Date.now() + 60_000) {
    return paypalToken.value;
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !secret) {
    throw new PaymentError("PayPal is not configured.");
  }

  const response = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const body = await responseJson(response);

  if (!response.ok || typeof body.access_token !== "string") {
    throw new PaymentError(
      providerError(body, "PayPal authentication failed."),
    );
  }

  paypalToken = {
    value: body.access_token,
    expiresAt: Date.now() + Number(body.expires_in ?? 300) * 1000,
  };
  return paypalToken.value;
}

async function createPaypalCheckout(input: CheckoutInput) {
  const token = await getPaypalToken();
  const payerEmail = input.payerEmail?.trim();
  const validPayerEmail =
    payerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail) ? payerEmail : null;
  const response = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: input.reference,
          custom_id: input.reference,
          description: input.submissionTitle.slice(0, 127),
          amount: {
            currency_code: input.currency,
            value: (input.amount / 100).toFixed(2),
          },
        },
      ],
      application_context: {
        brand_name: input.journalName.slice(0, 127),
        user_action: "PAY_NOW",
        return_url: input.callbackUrl,
        cancel_url: input.cancelUrl,
      },
      ...(validPayerEmail ? { payer: { email_address: validPayerEmail } } : {}),
    }),
  });
  const body = await responseJson(response);

  if (!response.ok || typeof body.id !== "string") {
    throw new PaymentError(
      providerError(body, "PayPal could not start this payment."),
    );
  }

  const links = Array.isArray(body.links)
    ? (body.links as { rel?: string; href?: string }[])
    : [];
  const approve = links.find(
    (link) => link.rel === "approve" || link.rel === "payer-action",
  );
  if (!approve?.href) {
    throw new PaymentError("PayPal did not return a checkout link.");
  }

  return { url: approve.href, providerTransactionId: body.id };
}

export async function verifyFlutterwaveTransaction(transactionId: string) {
  const secret = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secret) throw new PaymentError("Flutterwave is not configured.");

  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  const body = await responseJson(response);
  const data = body.data as
    | {
        id?: number;
        status?: string;
        amount?: number;
        currency?: string;
        tx_ref?: string;
      }
    | undefined;

  if (!response.ok || body.status !== "success" || !data) {
    throw new PaymentError(
      providerError(body, "Flutterwave could not verify this payment."),
    );
  }

  return {
    successful: data.status === "successful",
    transactionId: data.id ? String(data.id) : transactionId,
    reference: data.tx_ref ?? null,
    amountMinor: Math.round(Number(data.amount ?? 0) * 100),
    currency: (data.currency ?? "").toUpperCase(),
  };
}

export async function verifyPaystackTransaction(reference: string) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new PaymentError("Paystack is not configured.");

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  const body = await responseJson(response);
  const data = body.data as
    | {
        status?: string;
        reference?: string;
        amount?: number;
        currency?: string;
        id?: number;
      }
    | undefined;

  if (!response.ok || body.status !== true || !data) {
    throw new PaymentError(
      providerError(body, "Paystack could not verify this payment."),
    );
  }

  return {
    successful: data.status === "success",
    transactionId: data.id ? String(data.id) : null,
    reference: data.reference ?? reference,
    amountMinor: Number(data.amount ?? 0),
    currency: (data.currency ?? "").toUpperCase(),
  };
}

export async function capturePaypalOrder(orderId: string) {
  const token = await getPaypalToken();
  const response = await fetch(
    `${paypalBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    },
  );
  const body = await responseJson(response);
  const purchaseUnits = Array.isArray(body.purchase_units)
    ? (body.purchase_units as {
        payments?: {
          captures?: {
            id?: string;
            status?: string;
            amount?: { value?: string; currency_code?: string };
          }[];
        };
      }[])
    : [];
  const capture = purchaseUnits[0]?.payments?.captures?.[0];

  if (!response.ok || body.status !== "COMPLETED" || !capture) {
    throw new PaymentError(
      providerError(body, "PayPal could not capture this payment."),
    );
  }

  return {
    successful: capture.status === "COMPLETED" || body.status === "COMPLETED",
    transactionId: capture.id ?? orderId,
    amountMinor: Math.round(Number(capture.amount?.value ?? 0) * 100),
    currency: (capture.amount?.currency_code ?? "").toUpperCase(),
  };
}

export async function verifyPaypalWebhook(
  headers: Headers,
  event: Record<string, unknown>,
) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;

  const token = await getPaypalToken();
  const response = await fetch(
    `${paypalBase()}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: headers.get("paypal-auth-algo"),
        cert_url: headers.get("paypal-cert-url"),
        transmission_id: headers.get("paypal-transmission-id"),
        transmission_sig: headers.get("paypal-transmission-sig"),
        transmission_time: headers.get("paypal-transmission-time"),
        webhook_id: webhookId,
        webhook_event: event,
      }),
    },
  );
  const body = await responseJson(response);
  return body.verification_status === "SUCCESS";
}

type MarkPaidInput = {
  provider: PaymentProvider;
  providerReference?: string | null;
  providerTransactionId?: string | null;
  amountMinor?: number;
  currency?: string;
  metadata?: unknown;
};

export async function markPaymentPaid(input: MarkPaidInput) {
  const matches: { providerReference?: string; providerTransactionId?: string }[] =
    [];
  if (input.providerReference) {
    matches.push({ providerReference: input.providerReference });
  }
  if (input.providerTransactionId) {
    matches.push({ providerTransactionId: input.providerTransactionId });
  }
  if (!matches.length) return null;

  const payment = await db.payment.findFirst({
    where: { provider: input.provider, OR: matches },
    include: {
      submission: {
        include: {
          journal: { include: { publisher: true } },
          submittedBy: true,
          authors: true,
        },
      },
      paymentLink: true,
    },
  });

  if (!payment) return null;
  if (payment.status === "PAID") return payment;

  if (
    input.amountMinor !== undefined &&
    Number.isFinite(input.amountMinor) &&
    input.amountMinor !== payment.amount
  ) {
    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: "The amount returned by the provider did not match the fee.",
      },
    });
    return null;
  }

  if (
    input.currency &&
    input.currency.toUpperCase() !== payment.currency.toUpperCase()
  ) {
    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: "The currency returned by the provider did not match the fee.",
      },
    });
    return null;
  }

  const paid = await db.payment.update({
    where: { id: payment.id },
    data: {
      status: "PAID",
      paidAt: new Date(),
      providerTransactionId:
        input.providerTransactionId ?? payment.providerTransactionId,
      metadata:
        input.metadata === undefined
          ? payment.metadata
          : JSON.stringify(input.metadata),
      failureReason: null,
    },
  });

  if (payment.paymentLinkId) {
    await db.paymentLink.update({
      where: { id: payment.paymentLinkId },
      data: { status: "PAID", paidAt: new Date() },
    }).catch(() => undefined);
  }

  if (payment.batchId) {
    await db.submission.updateMany({
      where: { batchId: payment.batchId, status: { in: ["SUBMITTED", "EDITORIAL_REVIEW", "UNDER_REVIEW", "REVISION_REQUESTED", "RESUBMITTED", "COPYEDITING"] } },
      data: { status: "PRODUCTION" },
    }).catch(() => undefined);
  }

  const submission = payment.submission;
  if (submission) {
    if (submission.status === "COPYEDITING") {
      await db.submission.update({
        where: { id: submission.id },
        data: { status: "PRODUCTION" },
      });
      submission.status = "PRODUCTION";
    }
    try {
      await notifyPaymentReceived(submission, {
        amount: paid.amount,
        currency: paid.currency,
        provider: providerLabel(paid.provider),
      });
    } catch (error) {
      console.error("Could not send the payment email.", error);
    }
  }

  return paid;
}

export async function markPaymentFailed(
  provider: PaymentProvider,
  providerReference: string,
  reason: string,
) {
  const payment = await db.payment.findFirst({
    where: { provider, providerReference },
  });
  if (!payment || payment.status === "PAID") return payment;

  return db.payment.update({
    where: { id: payment.id },
    data: { status: "FAILED", failureReason: reason.slice(0, 500) },
  });
}

export function paymentAmountLabel(amount: number, currency: string) {
  return formatMoney(amount, currency);
}
