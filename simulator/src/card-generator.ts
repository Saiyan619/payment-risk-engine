import { GeneratedCardPayment, PaymentSource } from "./types.js";
import { Prng } from "./generator.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MIN_HISTORY = 20; // fraud only starts after a card has this many earlier payments

// The 14 categories the card model knows, split into everyday and risky ones.
const SAFE = [
  "entertainment", "food_dining", "gas_transport", "grocery_net", "health_fitness",
  "home", "kids_pets", "misc_pos", "personal_care", "shopping_pos", "travel",
] as const;
const RISKY = ["shopping_net", "misc_net", "grocery_pos"] as const;

interface Merchant { name: string; category: string }

interface CardState {
  cardRef: string;
  usualSpend: number;
  lastPaidAt: number;   // this card's own clock, in ms
  count: number;        // payments emitted so far for this card
  merchants: Merchant[];
}

export class CardPaymentGenerator implements PaymentSource {
  private readonly random: Prng;
  private readonly fraudRatio: number;
  private readonly cards: CardState[] = [];
  private readonly pending: GeneratedCardPayment[] = []; // burst payments waiting to go out
  private nextCardIndex = 0;
  private count = 0;

  constructor(seed: number, baseDate: string, fraudRatio = 0.2, cardCount = 5) {
    this.random = new Prng(seed);
    this.fraudRatio = fraudRatio;
    const start = new Date(baseDate).getTime();
    for (let i = 0; i < cardCount; i++) {
      const merchants: Merchant[] = [];
      for (let j = 0; j < 4; j++) {
        merchants.push({ name: `merchant_${i}_${j}`, category: SAFE[(i + j * 3) % SAFE.length] });
      }
      this.cards.push({
        cardRef: `tok_card_${String(i + 1).padStart(3, "0")}`,
        usualSpend: 20 + this.random.next() * 60,
        lastPaidAt: start + Math.floor(this.random.next() * 6 * HOUR),
        count: 0,
        merchants,
      });
    }
  }

  next(): GeneratedCardPayment {
    // A burst that was started earlier is sent out first, one payment per call.
    if (this.pending.length > 0) return this.pending.shift()!;

    const card = this.cards[this.nextCardIndex];
    this.nextCardIndex = (this.nextCardIndex + 1) % this.cards.length;

    const eligible = card.count >= MIN_HISTORY;
    const isFraud = eligible && this.random.next() < this.fraudRatio;
    if (!isFraud) return this.normal(card);

    const roll = this.random.next();
    if (roll < 0.25) return this.burst(card);
    if (roll < 0.35) return this.extreme(card);
    return this.nightFraud(card);
  }

  // ---- normal payment ----
  private normal(card: CardState): GeneratedCardPayment {
    card.lastPaidAt = this.toDaytime(card.lastPaidAt + (1 + this.random.next() * 11) * HOUR);
    const usual = this.pick(card.merchants);
    // 90% a usual merchant, 10% a brand new one (so merchant_seen_before is sometimes false)
    const merchant: Merchant = this.random.next() < 0.1
      ? { name: `new_shop_${this.count}`, category: usual.category }
      : usual;
    return this.make(card, this.ordinaryAmount(card), merchant, false);
  }

  // ---- fraud: night, large, risky category, new merchant ----
  private nightFraud(card: CardState): GeneratedCardPayment {
    card.lastPaidAt = this.toNight(card.lastPaidAt);
    const merchant: Merchant = { name: `fraud_shop_${this.count}`, category: this.pick(RISKY) };
    const amount = this.round(300 + this.random.next() * 1000);
    return this.make(card, amount, merchant, true);
  }

  // ---- fraud: 5 to 7 ordinary-size payments within about an hour ----
  // The model alone scores these low; the burst rule in /score-card catches them.
  private burst(card: CardState): GeneratedCardPayment {
    card.lastPaidAt = this.toNight(card.lastPaidAt);
    const size = 5 + Math.floor(this.random.next() * 3);
    const batch: GeneratedCardPayment[] = [];
    for (let i = 0; i < size; i++) {
      if (i > 0) card.lastPaidAt += (2 + this.random.next() * 6) * 60_000; // 2 to 8 minutes apart
      const m = this.pick(card.merchants);
      batch.push(this.make(card, this.ordinaryAmount(card), m, true));
    }
    this.pending.push(...batch.slice(1));
    return batch[0];
  }

  // ---- fraud: one payment above 2000 (tests the amount_out_of_range rule) ----
  private extreme(card: CardState): GeneratedCardPayment {
    card.lastPaidAt = this.toNight(card.lastPaidAt);
    const merchant: Merchant = { name: `fraud_shop_${this.count}`, category: this.pick(RISKY) };
    const amount = this.round(2100 + this.random.next() * 2000);
    return this.make(card, amount, merchant, true);
  }

  // ---- helpers ----
  private make(card: CardState, amount: number, merchant: Merchant, isFraud: boolean): GeneratedCardPayment {
    card.count += 1;
    this.count += 1;
    return {
      id: 900000 + this.count - 1,
      kind: "card",
      amount,
      cardRef: card.cardRef,
      merchant: merchant.name,
      category: merchant.category,
      paidAt: new Date(card.lastPaidAt),
      isFraud,
    };
  }

  private ordinaryAmount(card: CardState): number {
    return this.round(card.usualSpend * (0.5 + this.random.next()));
  }

  private round(n: number): number {
    return Math.round(n * 100) / 100;
  }

  private pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.random.next() * items.length)];
  }

  // If the time falls in the night window (22:00 to 03:59 UTC), push it to the
  // next morning so normal payments stay in the day. Always moves forward.
  private toDaytime(ts: number): number {
    const hour = Math.floor((ts % DAY) / HOUR);
    if (hour >= 4 && hour < 22) return ts;
    const dayStart = Math.floor(ts / DAY) * DAY;
    const base = hour >= 22 ? dayStart + DAY : dayStart;
    return base + 8 * HOUR + Math.floor(this.random.next() * 10 * HOUR);
  }

  // Next time in the night window (22:00 to 03:59 UTC) after ts. Always moves forward.
  private toNight(ts: number): number {
    const dayStart = Math.floor(ts / DAY) * DAY;
    let t = dayStart + 22 * HOUR + Math.floor(this.random.next() * 6 * HOUR);
    if (t <= ts) t += DAY;
    return t;
  }
}