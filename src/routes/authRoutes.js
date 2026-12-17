import { Router } from "express";
import {
  register,
  verifyEmail,
  resendVerification,
  login,
  verifyMfa,
  resendMfa,
  forgotPassword,
  resetPassword,
  refresh,
  logout,
} from "../controllers/authController.js";
import {
  rateLimitAuth,
  rateLimitMFA,
  requireMFAChallenge,
} from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";
import {
  registerSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  loginSchema,
  mfaVerifySchema,
  mfaResendSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  logoutSchema,
} from "../validators/authValidators.js";

const router = Router();

// Inscription et vérification d'adresse email
router.post("/register", rateLimitAuth, validateBody(registerSchema), register);
router.post("/verify-email", rateLimitAuth, validateBody(verifyEmailSchema), verifyEmail);
router.post("/resend-verification", rateLimitAuth, validateBody(resendVerificationSchema), resendVerification);

// Connexion et double authentification (MFA)
router.post("/login", rateLimitAuth, validateBody(loginSchema), login);
router.post("/mfa/verify", rateLimitMFA, validateBody(mfaVerifySchema), requireMFAChallenge, verifyMfa);
router.post("/mfa/resend", rateLimitMFA, validateBody(mfaResendSchema), requireMFAChallenge, resendMfa);

// Réinitialisation de mot de passe
router.post("/forgot-password", rateLimitAuth, validateBody(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", rateLimitAuth, validateBody(resetPasswordSchema), resetPassword);

// Renouvellement de session et déconnexion
router.post("/refresh", rateLimitAuth, validateBody(refreshTokenSchema), refresh);
router.post("/logout", rateLimitAuth, validateBody(logoutSchema), logout);

export default router;
