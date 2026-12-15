import { and, asc, eq, lte } from "drizzle-orm";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";
import { scorePayment } from "./scorer";
import { claimNextJob } from "./claimNextJob";
import { processJob, Scorer } from "./processJob";
import { scoreCard } from "./scorerCard";

type Job = typeof jobs.$inferSelect;

// So far the entirety of this code as been implying an happy path for now
// would come back to improve the code by aslo adding the faluire paths
let running = true;

const wait = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export const paymentWalletWorker = async(jobType: string, scorer: typeof scorePayment) => { 
    console.log("============== Worker Initialized!!!!!==============")
    while (running) {
       try {
         console.log("claiming jobs")
        const nextJob = await claimNextJob(jobType);


        if (!nextJob) {
            await wait(10000);
            continue;
        }
        console.log("processing Jobs")
        await processJob(nextJob, scorer);
       } catch (error) {
        console.error("worker error:", error);
        await wait(1000);
       }
    }
}

export const paymentCardWorker = async(jobType: string, scorer: Scorer) => { 
    console.log("============== Worker Initialized!!!!!==============")
    while (running) {
       try {
         console.log("claiming jobs")
        const nextJob = await claimNextJob(jobType);


        if (!nextJob) {
            await wait(10000);
            continue;
        }
        console.log("processing Jobs")
        await processJob(nextJob, scorer);
       } catch (error) {
        console.error("worker error:", error);
        await wait(1000);
       }
    }
}

paymentWalletWorker("score-payment", scorePayment);
paymentCardWorker("score-card-payment", scoreCard);