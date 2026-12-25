import { Router } from "express";
import { getStats } from "../controllers/statsController";

// Mounted at /api/stats
const router = Router();

router.get("/", getStats);

export default router;
