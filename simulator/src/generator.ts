import { GeneratedPayment, PAYMENT_TYPES, PaymentSource, PaymentType } from "./types.js";

export class Prng {
  private state: number;
  constructor(seed: number) { this.state = (seed >>> 0) || 1; }
  next(): number {
    // A small deterministic PRNG makes --seed useful: the same seed produces
    // the same rows, which makes receiver bugs repeatable during development.
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
}

export class SeededPaymentGenerator implements PaymentSource {
  private readonly random: Prng;
  private readonly fraudRatio: number;
  private readonly balances = { sender: 5000, receiver: 0 };
  private count = 0;
  constructor(seed: number, fraudRatio = 0.05) {
    this.random = new Prng(seed);
    this.fraudRatio = fraudRatio;
  }
  next(): GeneratedPayment {
    // isFraud is deliberately retained only in this internal row. The payload
    // builder never receives a request to expose it to the receiver.
    const isFraud = this.random.next() < this.fraudRatio;
    const type = isFraud ? (this.random.next() < 0.55 ? "TRANSFER" : "CASH_OUT") : this.pickType();
    const beforeSender = this.balances.sender;
    const beforeReceiver = this.balances.receiver;
    // Squaring the random value creates many small payments and fewer large
    // ones. Fraud amounts instead approach the sender's full balance.
    const drains = isFraud && beforeSender >= 1 && this.random.next() < 0.7;
    const amount = drains
      ? Math.round(beforeSender * 100) / 100
      : Math.max(1, Math.round((isFraud ? beforeSender * (0.85 + this.random.next() * 0.15) : Math.pow(this.random.next(), 2) * 2500 + 5) * 100) / 100);
    const senderAfter = type === "CASH_IN" ? beforeSender + amount : Math.max(0, beforeSender - amount);
    const receiverAfter = type === "CASH_OUT" || type === "DEBIT" ? beforeReceiver : beforeReceiver + amount;
    // Update balances only after calculating both sides, so the next row sees
    // the result of this transaction and the metadata remains internally consistent.
    this.balances.sender = senderAfter;
    this.balances.receiver = receiverAfter;
    this.count += 1;
    return {
      id: 302961 + this.count - 1, type, step: this.count, amount, kind: "wallet",
      senderBalanceBefore: beforeSender, senderBalanceAfter: senderAfter,
      receiverBalanceBefore: beforeReceiver, receiverBalanceAfter: receiverAfter, isFraud
    };
  }
  private pickType(): PaymentType {
    const n = this.random.next();
    // These ranges are the type weights. Keeping them in one function makes
    // the distribution easy to adjust without changing payment construction.
    if (n < 0.48) return "PAYMENT";
    if (n < 0.78) return "TRANSFER";
    if (n < 0.9) return "CASH_OUT";
    if (n < 0.97) return "CASH_IN";
    return "DEBIT";
  }
}