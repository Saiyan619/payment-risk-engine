import { Router } from "express";
import { webhook } from "../controllers/webhookController";

// Mounted at /api/webhooks
const router = Router();

router.post("/payments", webhook);

export default router;
