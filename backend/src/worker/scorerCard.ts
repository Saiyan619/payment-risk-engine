import { and, desc, eq, lt, ne } from "drizzle-orm";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";

export type PaymentForScoring = typeof payments.$inferSelect;

export interface ScoreResult {
    score: number;
    flagged: boolean;
    reason: string;
    threshold: number;
    modelVersion: string;
}

export interface CardHistory {
    prev_count: number;
    last_hour_count: number;
    secs_since_prev: number | null;
    mean_amount: number | null;
    merchant_seen_before: boolean;
}

const scoreCardPayment= async (payment: PaymentForScoring, history: CardHistory): Promise<ScoreResult> => {
         console.log("============== Scoring Payment!!!!!==============")
    const response = await fetch("http://localhost:8000/score-card", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            amount: Number(payment.amount),
            hour: payment.paidAt?.getUTCHours(),
            category: payment.category,
            history,
        }),
        // give up after 30s, well inside the 60s job lock, so no other worker can claim it meanwhile
        signal: AbortSignal.timeout(30_000),
    })

    if (!response.ok) {
        throw new Error(`Error scoring payment: ${response.statusText}`);
    }

    const data = await response.json();
    console.log("============== Scoring Result!!!!!==============")
    console.log(data)
    return {
        score: data.score,
        flagged: data.flagged,
        reason: data.reason,
        threshold: data.threshold,
        modelVersion: data.model_version
    }
      
}


const getCardHistory = async (payment: PaymentForScoring): Promise<CardHistory> => {
  // 1. guard the nullable fields (permanent failure, so it should go straight to dead)
  if (!payment.cardRef || !payment.paidAt) {
    throw new Error("card payment is missing cardRef or paidAt");
  }

  const t = payment.paidAt;

  // 2. earlier payments on the same card, newest first
  const earlier = await db
    .select({
      amount: payments.amount,
      paidAt: payments.paidAt,
      merchant: payments.merchant,
    })
    .from(payments)
    .where(
      and(
        eq(payments.cardRef, payment.cardRef),
        lt(payments.paidAt, t),
        ne(payments.id, payment.id),
      ),
    )
    .orderBy(desc(payments.paidAt));

  // 3. no earlier payments
  if (earlier.length === 0) {
    return {
      prev_count: 0,
      last_hour_count: 0,
      secs_since_prev: null,
      mean_amount: null,
      merchant_seen_before: false,
    };
  }

  // 4. compute the five numbers
  const oneHourAgo = t.getTime() - 3600 * 1000;

  const lastHourCount = earlier.filter(
    (r) => r.paidAt !== null && r.paidAt.getTime() >= oneHourAgo,
  ).length;

  const latest = earlier[0].paidAt; // newest, because of desc order
  const secsSincePrev = latest ? (t.getTime() - latest.getTime()) / 1000 : null;

  const meanAmount =
    earlier.reduce((sum, r) => sum + Number(r.amount), 0) / earlier.length;

  const merchantSeen = earlier.some((r) => r.merchant === payment.merchant);

  return {
    prev_count: earlier.length,
    last_hour_count: lastHourCount,
    secs_since_prev: secsSincePrev,
    mean_amount: meanAmount,
    merchant_seen_before: merchantSeen,
  };
};

export const scoreCard = async (payment:PaymentForScoring): Promise<ScoreResult> => {
       const cardHistory = await getCardHistory(payment);
       return scoreCardPayment(payment, cardHistory);
}