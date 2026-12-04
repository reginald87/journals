"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { startPayment } from "@/lib/payment-actions";
import type { PaymentProvider } from "@prisma/client";

type ProviderOption = {
  provider: PaymentProvider;
  label: string;
};

export function PaymentCheckoutForm({
  submissionId,
  providers,
}: {
  submissionId: string;
  providers: ProviderOption[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);

    const result = await startPayment(formData);

    setSubmitting(false);

    if (result?.ok && result.checkoutUrl) {
      window.location.href = result.checkoutUrl;
      return;
    }

    setError(result?.error ?? "Payment could not be started.");
  }

  if (!providers.length) {
    return (
      <div className="author-note">
        Online payment is not available for this fee yet. Contact the editorial
        office to arrange payment.
      </div>
    );
  }

  return (
    <form className="author-payment-form" onSubmit={handleSubmit}>
      <input type="hidden" name="submissionId" value={submissionId} />
      <p className="author-kicker">CHOOSE A PROVIDER</p>
      <div className="author-payment-providers">
        {providers.map((provider) => (
          <button
            key={provider.provider}
            type="submit"
            name="provider"
            value={provider.provider}
            className="author-provider"
            disabled={submitting}
          >
            <span>Pay with</span>
            <b>{provider.label}</b>
          </button>
        ))}
      </div>
      {error ? <p className="author-note">{error}</p> : null}
      <p className="author-note">
        You will be redirected to the provider&apos;s secure checkout. The
        journal records payment only after the provider confirms it.
      </p>
    </form>
  );
}
