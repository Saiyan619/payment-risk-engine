export const PAYMENT_TYPES = ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN", "DEBIT"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export interface GeneratedPayment {
  id: number;
  type: PaymentType;
  step: number;
  amount: number;
  senderBalanceBefore: number;
  senderBalanceAfter: number;
  receiverBalanceBefore: number;
  receiverBalanceAfter: number;
  isFraud: boolean;
}

export interface WebhookPayload {
  event: "charge.success";
  data: {
    id: number;
    reference: string;
    status: "success";
    amount: number;
    currency: "NGN";
    channel: "bank_transfer";
    paid_at: string;
    metadata: {
      type: PaymentType;
      step: number;
      oldbalance_org: number;
      newbalance_org: number;
      oldbalance_dest: number;
      newbalance_dest: number;
    };
  };
}

export interface PaymentSource {
  next(): GeneratedPayment;
}
