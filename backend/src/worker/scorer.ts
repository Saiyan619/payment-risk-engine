import type { payments } from "../db/schema";

export type PaymentForScoring = typeof payments.$inferSelect;

export interface ScoreResult {
    score: number;
    flagged: boolean;
    reason: string;
    threshold: number;
    modelVersion: string;
}



// REQUEST 
// {"type": "PAYMENT", 
// "amount": 9839.64, 
// "step": 1, 
// "old_balance": 170136}

// RESPONSE
// {
//   "score": 0,
//   "flagged": false,
//   "reason": "type_not_scored",
//   "threshold": 0.5,
//   "model_version": "rf-5feat-2026-12-09"
// }

export const scorePayment= async (payment: PaymentForScoring): Promise<ScoreResult> => {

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
        })
    })
    

    


    if (!response.ok) {
        throw new Error(`Error scoring payment: ${response.statusText}`);
    }

    const data = await response.json();
    

    return {
        score: data.score,
        flagged: data.flagged,
        reason: data.reason,
        threshold: data.threshold,
        modelVersion: data.model_version
    }
}