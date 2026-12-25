import { Request, Response } from "express";
import { z } from "zod";
import { and, count, desc, eq, getTableColumns } from "drizzle-orm";
import { db } from "../db/db";
import { PAYMENT_STATUSES, PaymentStatus, payments } from "../db/schema";

const listQuerySchema = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  kind: z.enum(["wallet", "card"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const idParamsSchema = z.object({ id: z.uuid() });

const reviewBodySchema = z.object({
  note: z.string().trim().max(500).optional(),
});

// Turns Zod's errors into a short list the frontend can show
const validationError = (res: Response, error: z.ZodError) =>
  res.status(400).json({
    error: "Invalid request",
    details: error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
  });

// The list leaves out the raw webhook body to keep responses small; the details endpoint has it
const { rawPayload, ...listColumns } = getTableColumns(payments);

// GET /api/payments?status=flagged&kind=card&page=1&pageSize=20
export const listPayments = async (req: Request, res: Response) => {
  const query = listQuerySchema.safeParse(req.query);
  if (!query.success) return validationError(res, query.error);
  const { status, kind, page, pageSize } = query.data;

  const where = and(
    status ? eq(payments.status, status) : undefined,
    kind ? eq(payments.kind, kind) : undefined,
  );

  const [rows, [{ total }]] = await Promise.all([
    db.select(listColumns)
      .from(payments)
      .where(where)
      .orderBy(desc(payments.createdAt), desc(payments.id)) // id breaks ties so pages never overlap
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(payments).where(where),
  ]);

  return res.json({ data: rows, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
};

// GET /api/payments/:id
export const getPayment = async (req: Request, res: Response) => {
  const params = idParamsSchema.safeParse(req.params);
  if (!params.success) return validationError(res, params.error);
  const { id } = params.data;

  const [payment] = await db.select().from(payments).where(eq(payments.id, id));
  if (!payment) return res.status(404).json({ error: "Payment not found" });

  return res.json(payment);
};

// Approve and block work the same way, so one function builds both handlers
const reviewPayment = (decision: Extract<PaymentStatus, "approved" | "blocked">) =>
  async (req: Request, res: Response) => {
    const params = idParamsSchema.safeParse(req.params);
    if (!params.success) return validationError(res, params.error);
    const { id } = params.data;

    // the body is optional: a request with no body has req.body undefined
    const body = reviewBodySchema.safeParse(req.body ?? {});
    if (!body.success) return validationError(res, body.error);

    // "status = flagged" is inside the update itself, so if two reviewers click at
    // the same time, only the first one changes the payment
    const [updated] = await db.update(payments)
      .set({
        status: decision,
        reviewedAt: new Date(),
        reviewNote: body.data.note ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(payments.id, id), eq(payments.status, "flagged")))
      .returning();

    if (updated) return res.json(updated);

    // nothing was updated: either the payment doesn't exist, or it isn't flagged
    const [existing] = await db.select({ status: payments.status })
      .from(payments)
      .where(eq(payments.id, id));
    if (!existing) return res.status(404).json({ error: "Payment not found" });

    return res.status(409).json({
      error: `Only flagged payments can be reviewed; this payment is ${existing.status}`,
      status: existing.status,
    });
  };

// POST /api/payments/:id/approve   body (optional): { "note": "..." }
export const approvePayment = reviewPayment("approved");

// POST /api/payments/:id/block     body (optional): { "note": "..." }
export const blockPayment = reviewPayment("blocked");
