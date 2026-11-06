import { Router } from "express";
import { webhook } from "../controllers/webhookController";

const router = Router();

router.post("/payments", webhook);

export default router;
