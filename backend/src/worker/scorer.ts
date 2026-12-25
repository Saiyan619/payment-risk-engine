import { eq } from "drizzle-orm";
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



export const scorePayment= async (payment: PaymentForScoring): Promise<ScoreResult> => {
         console.log("============== Scoring Payment!!!!!==============")
    const response = await fetch("http://localhost:8000/score", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            type: payment.type,
            amount: Number(payment.amount),
            step: payment.step,
            old_balance: Number(payment.oldBalanceOrg)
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