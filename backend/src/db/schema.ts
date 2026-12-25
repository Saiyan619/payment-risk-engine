import {
  pgTable, uuid, text, integer, numeric, jsonb, timestamp, index,
} from "drizzle-orm/pg-core";

export const PAYMENT_STATUSES = [
  "received", "scoring", "cleared", "flagged",
  "scoring_failed", "approved", "blocked",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type JobStatus = "pending" | "active" | "done" | "dead";

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),

  // the provider's (or simulator's) unique ID: this is the duplicate check
  providerPaymentId: text("provider_payment_id").notNull().unique(),

  // what the webhook sent (these are also the features for the scorer)
  type: text("type").notNull(),  // TRANSFER, CASH_OUT...
  amount: numeric("amount", { precision: 18, scale: 2, mode: "number" }).notNull(),
  step: integer("step"),
  oldBalanceOrg: numeric("oldbalance_org", { precision: 18, scale: 2, mode: "number" }),
  newBalanceOrg: numeric("newbalance_org", { precision: 18, scale: 2, mode: "number" }),
  oldBalanceDest: numeric("oldbalance_dest", { precision: 18, scale: 2, mode: "number" }),
  newBalanceDest: numeric("newbalance_dest", { precision: 18, scale: 2, mode: "number" }),
  rawPayload: jsonb("raw_payload").notNull(),  // the original body, for debugging
  cardRef: text("card_ref"),
  merchant: text("merchant"),
  category: text("category"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  kind: text("kind").$type<"wallet" | "card">().notNull().default("wallet"),
  reason: text("reason"),

  // business state
  status: text("status").$type<PaymentStatus>().notNull().default("received"),

  // filled in when a reviewer approves or blocks a flagged payment
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),

  // filled in by the worker
  fraudScore: numeric("fraud_score", { precision: 6, scale: 5, mode: "number" }),
  modelVersion: text("model_version"),
  thresholdUsed: numeric("threshold_used", { precision: 6, scale: 5, mode: "number" }),
  scoredAt: timestamp("scored_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("payments_status_created_idx").on(t.status, t.createdAt), // review queue, dashboard
  index("payments_card_paid_idx").on(t.cardRef, t.paidAt)
]);

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),  // "score-payment"
  // paymentId: uuid("payment_id").notNull().references(() => payments.id),
  payload: jsonb("payload").$type<{ paymentId: string }>().unique().notNull(),

  status: text("status").$type<JobStatus>().notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(5),
  runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastError: text("last_error"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("jobs_claim_idx").on(t.status, t.runAt),  // makes "find the next job" fast
]);