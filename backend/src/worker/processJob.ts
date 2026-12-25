import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";
import { PaymentForScoring, ScoreResult } from "./scorer";

type Job = typeof jobs.$inferSelect;
export type Scorer = (payment: PaymentForScoring) => Promise<ScoreResult>;

// So far the entirety of this code as been implying an happy path for now
// would come back to improve the code by aslo adding the faluire paths
// Update: Worked on some faliure paths solution, such as:
//  backoff strategy, max attempts limiter, and model error handling



// const THRESHOLD = 0.8;

// Wait doubles after each failed attempt: 5s, 10s, 20s, 40s...
const BASE_RETRY_DELAY_MS = 5_000;
const retryDelayMs = (attempt: number) => BASE_RETRY_DELAY_MS * 2 ** (attempt - 1);

export const processJob = async (job: Job, scorer: Scorer) => {
    processJob: console.log("===================job type:=================", job.type, "scorer:", scorer.name)
    const [payment] = await db.select().from(payments).where(eq(payments.id, job.payload.paymentId));
    if (job.attempts > job.maxAttempts) {
        await db.transaction(async (tx) => {
        await tx.update(jobs).set({
            status: "dead",
            lockedUntil: null,
            lastError: "max attempts exceeded",
        }).where(eq(jobs.id, job.id));

        await tx.update(payments).set({
            status: "scoring_failed",
            updatedAt: new Date(),
        }).where(eq(payments.id, job.payload.paymentId));
    });
        return true;
    }
    if (!payment) {
        await db.update(jobs).set({
            status: "dead",
            lockedUntil: null,
            lastError: "payment not found",
        }).where(eq(jobs.id, job.id))
        
        return true;
    }
    
    if (payment.scoredAt) {
        await db.update(jobs).set({
            status: "done",
            lockedUntil: null,
        }).where(eq(jobs.id, job.id))

        return true;
    }
        await db.update(payments).set({
            status: "scoring",
            updatedAt: new Date()
        }).where(eq(payments.id, payment.id));

        
       
    
        // building the happy part basically, dont forget to work on the failure paths
        try {
            const result = await scorer(payment);

    if (result.flagged) {
        await db.transaction(async(tx) => {
        await tx.update(payments).set({
            thresholdUsed: result.threshold,
            fraudScore: result.score,
            status: "flagged",
            modelVersion: result.modelVersion,
            reason: result.reason,
            scoredAt: new Date(),
            updatedAt: new Date(),
        }).where(eq(payments.id, payment.id));

        await tx.update(jobs).set({
            status: "done",
            lockedUntil: null,
            lastError: null,
        }).where(eq(jobs.id, job.id));
        console.log("============== Job Done!!!!!==============")
        console.log("============== Suspicious Payment!!!!!==============")
    });

    }else{
        await db.transaction(async(tx) => {
        await tx.update(payments).set({
            fraudScore: result.score,
            status: "cleared",
            modelVersion: result.modelVersion,
            thresholdUsed: result.threshold,
            reason: result.reason,
            scoredAt: new Date(),
            updatedAt: new Date(),
        }).where(eq(payments.id, payment.id));

        await tx.update(jobs).set({
            status: "done",
            lockedUntil: null,
            lastError: null,
        }).where(eq(jobs.id, job.id));
        console.log("==============Job Done!!!!!==============")
        console.log("==============Authentic Payment!!!!!==============")

    });
        }
    } catch (error) {
            console.error("Error processing job:", error);
            const lastError = error instanceof Error ? error.message : String(error);

            // claimNextJob already counted this attempt, so don't add to it here
            if (job.attempts >= job.maxAttempts) {
                await db.transaction(async(tx) => {
                    await tx.update(jobs).set({
                        status: "dead",
                        lockedUntil: null,
                        lastError,
                    }).where(eq(jobs.id, job.id));

                    await tx.update(payments).set({
                        status: "scoring_failed",
                        updatedAt: new Date()
                    }).where(eq(payments.id, payment.id));
                });
                console.log("============== Job Dead, Payment Scoring Failed!!!!!==============")
            } else {
                // the payment stays in "scoring" while there are still retries left
                await db.update(jobs).set({
                    status: "pending",
                    lockedUntil: null,
                    runAt: new Date(Date.now() + retryDelayMs(job.attempts)),
                    lastError,
                }).where(eq(jobs.id, job.id));
                console.log("============== Returned to pending!!!!!==============")
            }
        }
        
         return true
    }

   
