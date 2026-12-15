import dotenv from "dotenv";
dotenv.config();
import crypto from "crypto"
import { Request, Response } from "express";
import { db } from "../db/db";
import { jobs, payments } from "../db/schema";
import { validatePaymentEventSchema } from "../utils/validatePaymentEvent";
import { paymentWebhookEvent } from "../utils/validatePaymentEvent";

  // Step 1: Fail early if the sender didn't even provide a signature header
  // Step 2: compute with a sha-512 algo with using the provider raw body and secret
const verifySignature = (rawBody: Buffer, incomingHeader: string|undefined, secret: string) => {
   //keep in my the incomingHeader IS the signature sent by the payment provider, 
   // and the secret is the one you set in your environment variables. 
    if (!incomingHeader) {
        return false;
    }

    //
    const myComputedSignature = crypto.createHmac("SHA-512", secret).update(rawBody).digest("hex");

    // Convert the computed signature and the incoming header to Buffers as thats what crypto.timingSafeEqual() expects.
    const bufferA = Buffer.from(myComputedSignature, "utf-8")
    const bufferB = Buffer.from(incomingHeader, "utf-8")

    // found out crypto.timingSafeEqual(a, b) has a strict rule: 
    // both Buffers must have the exact same byte length, or Node will 
    // crash and throw a RangeError
    if (bufferA.length !== bufferB.length) {
        return false
    }

    return crypto.timingSafeEqual(bufferA, bufferB); 
}


// The whole webook function flow in one picture

// Keep the raw message untouched.
// Check the signature to prove it’s from the payment provider.
// Read the message into an object.
// Open a transaction (all or nothing).
// Check the logbook so duplicates are skipped.
// Find which user it’s about using metadata.
// Save the subscription, but only if the event is newer than what’s stored.
// Mark the event as processed.
// Reply 200 if all good, 500 if something broke.
export const webhook = async(req: Request, res: Response) => {
    const raw_body = Buffer.isBuffer(req.body) ? req.body : Buffer.from("")
    const verifySig = verifySignature(raw_body, req.header("x-paystack-signature"), process.env.WEBHOOK_SECRET!);
    if (!verifySig) {
        return res.status(401).send("Invalid signature");
    }
   
    try {
        let event: paymentWebhookEvent ;
        try {

            const parsedEvent = JSON.parse(raw_body.toString("utf-8"));
            let validationResult = validatePaymentEventSchema.safeParse(parsedEvent);
            if (!validationResult.success || validationResult.data.data.metadata.kind !== "wallet" && validationResult.data.data.metadata.kind !== "card") {
                return res.status(400).send("Invalid payment webhook payload");
            }
            event = validationResult.data;
        } catch {
            return res.status(400).send("Invalid JSON payload");
        }
        
        await db.transaction(async(tx) => {
        if (["charge.success", "charge.failure", "charge.deleted"].includes(event.event)) {
            if (event.data.metadata.kind === "wallet") {
                const insertedPayment = await tx.insert(payments).values({
            providerPaymentId: event.data.reference,
            type: event.data.metadata.type,
            amount: event.data.amount / 100,
            step: event.data.metadata.step,
            oldBalanceOrg: event.data.metadata.oldbalance_org,
            newBalanceOrg: event.data.metadata.newbalance_org,
            oldBalanceDest: event.data.metadata.oldbalance_dest,
            newBalanceDest: event.data.metadata.newbalance_dest,
            paidAt: new Date(event.data.paid_at),
            kind: "wallet",
            rawPayload: event,

        }).onConflictDoNothing().returning({id: payments.id});

        if (insertedPayment.length === 0) {
            return;
        }

        const paymentId = insertedPayment[0].id;

        const insertedJob = await tx.insert(jobs).values({
            type: "score-payment",
            payload: { paymentId:  paymentId},
        }).onConflictDoNothing().returning();

        if (insertedJob.length === 0) {
            return;
        }

        
        }else{
            const insertedPayment = await tx.insert(payments).values({
            providerPaymentId: event.data.reference,
            type: "CARD",
            amount: event.data.amount / 100,
            cardRef: event.data.metadata.card_ref,
            merchant: event.data.metadata.merchant,
            category: event.data.metadata.category,
            paidAt: new Date(event.data.paid_at),
            kind: "card",
            rawPayload: event,

        }).onConflictDoNothing().returning({id: payments.id});

        if (insertedPayment.length === 0) {
            return;
        }

            const paymentId = insertedPayment[0].id;

            const insertedJob = await tx.insert(jobs).values({
                type: "score-card-payment",
                payload: { paymentId:  paymentId},
            }).onConflictDoNothing().returning();

            if (insertedJob.length === 0) {
                return;
            }

        }
            
    }
        
    })

    return res.status(200).send("OK");
    } catch (error) {
        console.error("webhook processing failed", error);
    return res.status(500).send("Webhook processing failed");
    }

}