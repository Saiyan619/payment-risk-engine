import { GeneratedPayment, WebhookPayload } from "./types.js";

export function buildPayload(payment: GeneratedPayment, runId: string, baseDate: string): WebhookPayload {
  // step is the simulated provider timeline. It is not wall-clock time, which
  // keeps seeded runs stable and makes paid_at predictable in tests.
  const paidAt = new Date(new Date(baseDate).getTime() + payment.step * 60 * 60 * 1000).toISOString();
  return {
    event: "charge.success",
    data: {
      // The reference is the receiver's idempotency key. A retry reuses this
      // payload, so it also reuses this exact reference.
      id: payment.id, reference: `ref_${runId}_${payment.step}`, status: "success",
      amount: Math.round(payment.amount * 100), currency: "NGN", channel: "bank_transfer", paid_at: paidAt,
      metadata: {
        type: payment.type, step: payment.step,
        oldbalance_org: payment.senderBalanceBefore, newbalance_org: payment.senderBalanceAfter,
        oldbalance_dest: payment.receiverBalanceBefore, newbalance_dest: payment.receiverBalanceAfter
      }
    }
  };
}

export function malformedPayload(payload: WebhookPayload): string {
  // Clone before corrupting the body: the valid payload is still needed for
  // duplicate and retry semantics, while this request should be one-shot.
  const value = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;
  const data = value.data as Record<string, unknown>;
  data.amount = "not-an-integer";
  delete data.reference;
  return JSON.stringify(value);
}
