import { Request, Response } from "express";
import { count } from "drizzle-orm";
import { db } from "../db/db";
import { PAYMENT_STATUSES, PaymentStatus, payments } from "../db/schema";

// GET /api/stats
export const getStats = async (_req: Request, res: Response) => {
  const rows = await db.select({ status: payments.status, count: count() })
    .from(payments)
    .groupBy(payments.status);

  // every status is listed, with 0 for ones that have no payments yet
  const byStatus = Object.fromEntries(PAYMENT_STATUSES.map((s) => [s, 0])) as Record<PaymentStatus, number>;
  for (const row of rows) byStatus[row.status] = row.count;
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return res.json({ total, byStatus });
};
