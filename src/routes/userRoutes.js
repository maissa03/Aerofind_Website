import { Router } from "express";
import {
  getProfile,
  updateProfile,
  deleteProfile,
  getHistory,
  getPermissions,
  upgradePremium,
} from "../controllers/userController.js";
import { getMyDeclarations } from "../controllers/declarationController.js";
import { authenticateJWT } from "../middlewares/auth.js";
import { validateBody, validateQuery } from "../middlewares/validate.js";
import {
  updateProfileSchema,
  historyQuerySchema,
  upgradePremiumSchema,
} from "../validators/userValidators.js";
import { getMyDeclarationsQuerySchema } from "../validators/declarationValidators.js";

const router = Router();

// Toutes les routes /api/users/me exigent l'authentification JWT
router.get("/me", authenticateJWT, getProfile);
router.get(
  "/me/declarations",
  authenticateJWT,
  validateQuery(getMyDeclarationsQuerySchema),
  getMyDeclarations,
);
router.patch(
  "/me",
  authenticateJWT,
  validateBody(updateProfileSchema),
  updateProfile,
);
router.delete("/me", authenticateJWT, deleteProfile);
router.get(
  "/me/history",
  authenticateJWT,
  validateQuery(historyQuerySchema),
  getHistory,
);
router.get("/me/permissions", authenticateJWT, getPermissions);
router.post(
  "/me/upgrade",
  authenticateJWT,
  validateBody(upgradePremiumSchema),
  upgradePremium,
);

export default router;
