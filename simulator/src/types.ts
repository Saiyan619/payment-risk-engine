export const PAYMENT_TYPES = ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN", "DEBIT"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export interface GeneratedPayment {
  id: number;
  type: PaymentType;
  kind: "wallet";
  step: number;
  amount: number;
  senderBalanceBefore: number;
  senderBalanceAfter: number;
  receiverBalanceBefore: number;
  receiverBalanceAfter: number;
  isFraud: boolean;
}

export interface GeneratedCardPayment {
  kind: "card";
  id: number;
  cardRef: string;
  merchant: string;
  category: string;
  amount: number;
  paidAt: Date;
  isFraud: boolean;
}

export type AnyGeneratedPayment = GeneratedPayment | GeneratedCardPayment;

// Metadata becomes two shapes, told apart by its kind
export interface WalletMetadata {
  kind: "wallet";
  type: PaymentType;
  step: number;
  oldbalance_org: number;
  newbalance_org: number;
  oldbalance_dest: number;
  newbalance_dest: number;
}

export interface CardMetadata {
  kind: "card";
  card_ref: string;   // a token, never a real card number
  merchant: string;
  category: string;
}

export interface WebhookPayload {
  event: "charge.success";
  data: {
    id: number;
    reference: string;
    status: "success";
    amount: number;
    currency: "NGN" | "USD"; // wallet payments are NGN, card payments are USD
    channel: "bank_transfer" | "card";
    paid_at: string;
    metadata: WalletMetadata | CardMetadata;
  };
}

export interface PaymentSource {
  next(): AnyGeneratedPayment;
}
