import { Router } from "express";
import {
  authenticate,
  requireRole,
  checkMatchAccess,
  verifyDeclarationAccess,
} from "../middlewares/auth.js";
import {
  validateBody,
  validateQuery,
  validateObjectId,
} from "../middlewares/validate.js";
import {
  runMatchesSchema,
  listMatchesQuerySchema,
  recalculateMatchSchema,
  acceptMatchSchema,
  rejectMatchSchema,
  matchFeedbackSchema,
  verificationRequestSchema,
  verificationResponseSchema,
} from "../validators/matchValidators.js";
import * as matchController from "../controllers/matchController.js";
import * as verificationController from "../controllers/verificationController.js";

const router = Router();

// 1. Lancer / recalculer le matching en masse
router.post(
  "/run",
  authenticate,
  checkMatchAccess,
  validateBody(runMatchesSchema),
  matchController.runMatches
);

// 2. Lister les correspondances (Staff uniquement)
router.get(
  "/",
  authenticate,
  requireRole("staff"),
  validateQuery(listMatchesQuerySchema),
  matchController.listMatches
);

// 3. Détails d'une correspondance
router.get(
  "/:id",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  matchController.getMatchDetails
);

// 4. Recalculer le score après nouvelle information
router.post(
  "/:id/recalculate",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  verifyDeclarationAccess,
  validateBody(recalculateMatchSchema),
  matchController.recalculateMatch
);

// 5. Accepter une correspondance
router.post(
  "/:id/accept",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  validateBody(acceptMatchSchema),
  matchController.acceptMatch
);

// 6. Refuser une correspondance
router.post(
  "/:id/reject",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  validateBody(rejectMatchSchema),
  matchController.rejectMatch
);

// 7. Envoyer un feedback sur une correspondance
router.post(
  "/:id/feedback",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  validateBody(matchFeedbackSchema),
  matchController.submitFeedback
);

// 8. Demander une vérification de propriété
router.post(
  "/:id/verification-request",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  validateBody(verificationRequestSchema),
  verificationController.requestVerification
);

// 9. Soumettre une réponse de vérification
router.post(
  "/:id/verification-response",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  validateBody(verificationResponseSchema),
  verificationController.submitVerificationResponse
);

// 10. Consulter l'état de vérification
router.get(
  "/:id/verification",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  checkMatchAccess,
  verificationController.getVerification
);

export default router;
