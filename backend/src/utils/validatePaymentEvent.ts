import { z } from "zod";

const PAYMENT_EVENTS = ["charge.success", "charge.failure", "charge.deleted"] as const;
const PAYMENT_TYPES = ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN", "DEBIT"] as const;

const nonEmptyString = z.string().trim().min(1);

export const validatePaymentEventSchema = z.object({
  event: z.enum(PAYMENT_EVENTS),
  data: z.object({
    id: z.number().int(),
    reference: nonEmptyString,
    status: nonEmptyString,
    amount: z.number().int(),
    currency: nonEmptyString,
    channel: nonEmptyString,
    paid_at: nonEmptyString,
    metadata: z.object({
      type: z.enum(PAYMENT_TYPES),
      step: z.number().int(),
      oldbalance_org: z.number(),
      newbalance_org: z.number(),
      oldbalance_dest: z.number(),
      newbalance_dest: z.number(),
    }),
  }),
});

export type paymentWebhookEvent = z.infer<typeof validatePaymentEventSchema>;
