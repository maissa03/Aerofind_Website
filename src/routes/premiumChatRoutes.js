import { Router } from "express";
import {
  authenticate,
  requireRole,
  requirePremium,
} from "../middlewares/auth.js";
import { validateBody, validateObjectId } from "../middlewares/validate.js";
import {
  createChatSessionSchema,
  chatMessageSchema,
  completeChatSchema,
} from "../validators/matchValidators.js";
import * as chatController from "../controllers/chatController.js";

const router = Router();

// Démarrer une conversation guidée
router.post(
  "/sessions",
  authenticate,
  requireRole("staff", "user"),
  requirePremium,
  validateBody(createChatSessionSchema),
  chatController.createSession,
);

// Consulter les questions et réponses
router.get(
  "/sessions/:sessionId",
  authenticate,
  requireRole("staff", "user"),
  requirePremium,
  validateObjectId("sessionId"),
  chatController.getSession,
);

// Répondre et obtenir la prochaine question ciblée
router.post(
  "/sessions/:sessionId/messages",
  authenticate,
  requireRole("staff", "user"),
  requirePremium,
  validateObjectId("sessionId"),
  validateBody(chatMessageSchema),
  chatController.sendMessage,
);

// Terminer le questionnaire et structurer les indices
router.post(
  "/sessions/:sessionId/complete",
  authenticate,
  requireRole("staff", "user"),
  requirePremium,
  validateObjectId("sessionId"),
  validateBody(completeChatSchema),
  chatController.completeSession,
);

export default router;
