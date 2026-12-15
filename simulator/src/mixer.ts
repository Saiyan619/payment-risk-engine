import { AnyGeneratedPayment, PaymentSource } from "./types.js";
import { Prng } from "./generator.js";

// Rolls a seeded random number per payment: under cardShare means card, else wallet.
// It has its own Prng, so it doesn't disturb either generator's sequence.
export class MixedSource implements PaymentSource {
  private readonly random: Prng;
  constructor(
    private readonly wallet: PaymentSource,
    private readonly card: PaymentSource,
    private readonly cardShare: number,
    seed: number,
  ) {
    this.random = new Prng(seed + 1);
  }
  next(): AnyGeneratedPayment {
    return this.random.next() < this.cardShare ? this.card.next() : this.wallet.next();
  }
}