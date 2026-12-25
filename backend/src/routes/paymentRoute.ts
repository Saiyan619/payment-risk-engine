import { Router } from "express";
import { approvePayment, blockPayment, getPayment, listPayments } from "../controllers/paymentController";

// Mounted at /api/payments
const router = Router();

router.get("/", listPayments);
router.get("/:id", getPayment);
router.post("/:id/approve", approvePayment);
router.post("/:id/block", blockPayment);

export default router;
