import express from "express";
import { authenticateJWT, auditLog } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";
import { createReportBodySchema } from "../validators/reportValidator.js";
import { createReport } from "../controllers/reportController.js";

const router = express.Router();

/**
 * POST /api/reports
 * Créer un signalement (voyageurs, agents, administrateurs)
 */
router.post(
  "/",
  authenticateJWT,
  validateBody(createReportBodySchema),
  auditLog("report.create"),
  createReport
);

export default router;
