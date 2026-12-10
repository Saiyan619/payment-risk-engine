import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";
import { scorePayment } from "./scorer";

type Job = typeof jobs.$inferSelect;

// So far the entirety of this code as been implying an happy path for now
// would come back to improve the code by aslo adding the faluire paths



// const THRESHOLD = 0.8;

export const processJob = async (job: Job) => {
    const [payment] = await db.select().from(payments).where(eq(payments.id, job.payload.paymentId));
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
    const result = await scorePayment(payment);
    if (result.flagged) {
        await db.transaction(async(tx) => {
        await tx.update(payments).set({
            thresholdUsed: result.threshold,
            fraudScore: result.score,
            status: "flagged",
            modelVersion: result.modelVersion,
            scoredAt: new Date(),
            updatedAt: new Date(),
        }).where(eq(payments.id, payment.id));

        await tx.update(jobs).set({
            status: "done",
            lockedUntil: null,
            lastError: null,
        }).where(eq(jobs.id, job.id));
        console.log("============== Suspicious Payment!!!!!==============")
    });
    }else{
        await db.transaction(async(tx) => {
        await tx.update(payments).set({
            fraudScore: result.score,
            status: "cleared",
            modelVersion: result.modelVersion,
            scoredAt: new Date(),
            updatedAt: new Date(),
        }).where(eq(payments.id, payment.id));

        await tx.update(jobs).set({
            status: "done",
            lockedUntil: null,
            lastError: null,
        }).where(eq(jobs.id, job.id));
        console.log("==============Authentic Payment!!!!!==============")

    });
    }
    

    return true
}