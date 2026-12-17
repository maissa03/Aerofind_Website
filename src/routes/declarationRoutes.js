import { Router } from "express";
import {
  createDeclaration,
  getDeclarationById,
  updateDeclaration,
  deleteDeclaration,
  updateDeclarationStatus,
  recoverDeclaration,
} from "../controllers/declarationController.js";
import * as matchController from "../controllers/matchController.js";
import * as predictionController from "../controllers/predictionController.js";
import {
  authenticate,
  authenticateJWT,
  requireRole,
  requirePremium,
  loadDeclaration,
  verifyDeclarationAccess,
} from "../middlewares/auth.js";
import { validateBody, validateObjectId } from "../middlewares/validate.js";
import {
  createDeclarationSchema,
  updateDeclarationSchema,
  updateStatusSchema,
} from "../validators/declarationValidators.js";
import {
  locationPredictionSchema,
  predictionFeedbackSchema,
  premiumRecalculateSchema,
} from "../validators/matchValidators.js";

const router = Router();

// --- Routes Binôme 1 (CRUD & Gestion du cycle de vie) ---

// Création d'une déclaration (lost ou found)
router.post(
  "/",
  authenticateJWT,
  validateBody(createDeclarationSchema),
  createDeclaration,
);

// Consultation des détails d'une déclaration
router.get(
  "/:id",
  authenticateJWT,
  validateObjectId("id"),
  loadDeclaration,
  getDeclarationById,
);

// Mise à jour des champs autorisés d'une déclaration
router.patch(
  "/:id",
  authenticateJWT,
  validateObjectId("id"),
  validateBody(updateDeclarationSchema),
  loadDeclaration,
  updateDeclaration,
);

// Suppression logique d'une déclaration
router.delete(
  "/:id",
  authenticateJWT,
  validateObjectId("id"),
  loadDeclaration,
  deleteDeclaration,
);

// Transition de statut contrôlée
router.patch(
  "/:id/status",
  authenticateJWT,
  validateObjectId("id"),
  validateBody(updateStatusSchema),
  loadDeclaration,
  updateDeclarationStatus,
);

// Confirmation de la récupération / restitution
router.post(
  "/:id/recover",
  authenticateJWT,
  validateObjectId("id"),
  loadDeclaration,
  recoverDeclaration,
);

// --- Routes Binôme 3 (Matching & Prédiction de localisation) ---

// 1. Matches d'une déclaration
router.get(
  "/:id/matches",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  verifyDeclarationAccess,
  matchController.getDeclarationMatches,
);

// 2. Prédire les zones selon parcours, réponses et historique
router.post(
  "/:id/location-predictions",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  verifyDeclarationAccess,
  requirePremium,
  validateBody(locationPredictionSchema),
  predictionController.createPrediction,
);

// 3. Voir les zones probables, confiance et explications
router.get(
  "/:id/location-predictions",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  verifyDeclarationAccess,
  requirePremium,
  predictionController.getPredictions,
);

// 4. Confirmer ou corriger la zone réelle
router.post(
  "/:id/location-predictions/:predictionId/feedback",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  validateObjectId("predictionId"),
  verifyDeclarationAccess,
  requirePremium,
  validateBody(predictionFeedbackSchema),
  predictionController.submitPredictionFeedback,
);

// 5. Recalculer le matching avec les probabilités de zone
router.post(
  "/:id/matches/premium-recalculate",
  authenticate,
  requireRole("staff", "user"),
  validateObjectId("id"),
  verifyDeclarationAccess,
  requirePremium,
  validateBody(premiumRecalculateSchema),
  matchController.recalculatePremiumMatches,
);

export default router;
