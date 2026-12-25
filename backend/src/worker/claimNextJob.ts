import { and, asc, eq, lte, or } from "drizzle-orm";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";
import { scorePayment } from "./scorer";

type Job = typeof jobs.$inferSelect;

export const claimNextJob = async (type: string) => {
    return await db.transaction(async(tx) => {
        const next = await tx
            .select()
            .from(jobs)
            .where(and(
                eq(jobs.type, type),
                or(
                    and(
                        lte(jobs.runAt, new Date()),
                eq(jobs.status, "pending"),
                    ),
                    and(
                        eq(jobs.status, "active"),
                        lte(jobs.lockedUntil, new Date()),
                    )
                )
                
            ))
            .orderBy(asc(jobs.runAt))
            .limit(1)
            .for("update", { skipLocked: true });
    const nextJob = next[0];
    if (nextJob === undefined) {
        return null;
    }
    // console.log(nextJob)
    const [claimJob] = await tx.update(jobs).set({
        status: "active",
        lockedUntil: new Date(Date.now() + 60 * 1000),
        attempts: nextJob.attempts + 1
    }).where(eq(jobs.id, nextJob.id)).returning();
    // console.log(claimJob)
    console.log("=============claimed job================")
    return claimJob ?? null;   
    })
     
}



// export const claimNextCardJob = async () => {
//     return await db.transaction(async(tx) => {
//         const next = await tx
//             .select()
//             .from(jobs)
//             .where(and(
//                 lte(jobs.runAt, new Date()),
//                 eq(jobs.status, "pending"),
//                 eq(jobs.type, "score-card-payment")
//             ))
//             .orderBy(asc(jobs.runAt))
//             .limit(1)
//             .for("update", { skipLocked: true });
//     const nextJob = next[0];
//     if (nextJob === undefined) {
//         return null;
//     }
//     // console.log(nextJob)
//     const [claimJob] = await tx.update(jobs).set({
//         status: "active",
//         lockedUntil: new Date(Date.now() + 60 * 1000),
//         attempts: nextJob.attempts + 1
//     }).where(eq(jobs.id, nextJob.id)).returning();
//     // console.log(claimJob)
//     console.log("=============claimed job================")
//     return claimJob ?? null;   
//     })
     
// }
