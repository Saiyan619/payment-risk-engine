import { z } from "zod";

const PAYMENT_EVENTS = ["charge.success", "charge.failure", "charge.deleted"] as const;
const WALLET_TYPES = ["PAYMENT", "TRANSFER", "CASH_OUT", "CASH_IN", "DEBIT"] as const;
const CARD_CATEGORIES = [
  "entertainment", "food_dining", "gas_transport", "grocery_net", "grocery_pos",
  "health_fitness", "home", "kids_pets", "misc_net", "misc_pos",
  "personal_care", "shopping_net", "shopping_pos", "travel",
] as const;

const nonEmptyString = z.string().trim().min(1);

// Each model was trained on one currency, so each kind of payment must use it
const CURRENCY_BY_KIND = { wallet: "NGN", card: "USD" } as const;

const walletMetadata = z.object({
  kind: z.literal("wallet"),
  type: z.enum(WALLET_TYPES),
  step: z.number().int(),
  oldbalance_org: z.number(),
  newbalance_org: z.number(),
  oldbalance_dest: z.number(),
  newbalance_dest: z.number(),
});

const cardMetadata = z.object({
  kind: z.literal("card"),
  card_ref: nonEmptyString,
  merchant: nonEmptyString,
  category: z.enum(CARD_CATEGORIES),
});

export const validatePaymentEventSchema = z.object({
  event: z.enum(PAYMENT_EVENTS),
  data: z.object({
    id: z.number().int(),
    reference: nonEmptyString,
    status: nonEmptyString,
    amount: z.number().int().positive(),
    currency: nonEmptyString,
    channel: nonEmptyString,
    paid_at: z.iso.datetime({ offset: true }),
    metadata: z.discriminatedUnion("kind", [walletMetadata, cardMetadata]),
  }).refine((data) => data.currency === CURRENCY_BY_KIND[data.metadata.kind], {
    path: ["currency"],
    message: "wallet payments must be in NGN and card payments in USD",
  }),
});

export type paymentWebhookEvent = z.infer<typeof validatePaymentEventSchema>;