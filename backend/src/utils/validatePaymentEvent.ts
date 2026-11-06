const PAYMENT_EVENTS = ["charge.success", "charge.failure", "charge.deleted"];
const PAYMENT_TYPES = ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN", "DEBIT"] as const;

export type PaymentWebhookEvent = {
  event: (typeof PAYMENT_EVENTS)[number];
  data: {
    id: number;
    reference: string;
    status: string;
    amount: number;
    currency: string;
    channel: string;
    paid_at: string;
    metadata: {
      type: (typeof PAYMENT_TYPES)[number];
      step: number;
      oldbalance_org: number;
      newbalance_org: number;
      oldbalance_dest: number;
      newbalance_dest: number;
    };
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export function validatePaymentEvent(value: unknown): value is PaymentWebhookEvent {
  if (!isRecord(value) || !PAYMENT_EVENTS.includes(value.event as (typeof PAYMENT_EVENTS)[number])) {
    return false;
  }

  const data = value.data;
  if (!isRecord(data)) {
    return false;
  }

  const metadata = data.metadata;
  if (!isRecord(metadata)) {
    return false;
  }

  return (
    Number.isInteger(data.id) &&
    isNonEmptyString(data.reference) &&
    isNonEmptyString(data.status) &&
    isFiniteNumber(data.amount) &&
    Number.isInteger(data.amount) &&
    isNonEmptyString(data.currency) &&
    isNonEmptyString(data.channel) &&
    isNonEmptyString(data.paid_at) &&
    PAYMENT_TYPES.includes(metadata.type as (typeof PAYMENT_TYPES)[number]) &&
    Number.isInteger(metadata.step) &&
    isFiniteNumber(metadata.oldbalance_org) &&
    isFiniteNumber(metadata.newbalance_org) &&
    isFiniteNumber(metadata.oldbalance_dest) &&
    isFiniteNumber(metadata.newbalance_dest)
  );
}
