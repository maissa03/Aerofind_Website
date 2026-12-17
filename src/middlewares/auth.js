import jwt from "jsonwebtoken";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { AppError } from "../utils/AppError.js";
import User from "../models/User.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Match from "../models/Match.js";
import MfaChallenge from "../models/mfa_challenges.js";
import AuditLog from "../models/AuditLog.js";

const JWT_SECRET = process.env.JWT_SECRET || "aerofind_jwt_secret_dev_key";

/**
 * Gestionnaire standard de dépassement de débit (429 RATE_LIMIT_EXCEEDED)
 */
const rateLimitHandler = (req, res, next) => {
  next(
    new AppError("RATE_LIMIT_EXCEEDED", [
      { field: "rate_limit", code: "RATE_LIMIT_EXCEEDED" },
    ]),
  );
};

/**
 * Limiteur pour les tentatives d'authentification (20 requêtes / 15 minutes)
 */
export const rateLimitAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Limiteur strict pour la validation MFA (5 requêtes / 5 minutes)
 */
export const rateLimitMFA = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Limiteur pour les routes publiques (60 req / min par IP)
 */
export const publicRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Limiteur pour les routes connectées (120 req / min par utilisateur ou IP)
 */
export const authenticatedRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Limiteur pour les routes de recherche vocale et image (10 req / min)
 */
export const mediaRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Limiteur pour l'export CSV (5 requêtes / 10 min)
 */
export const exportRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/**
 * Authentification JWT obligatoire
 */
export const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("AUTH_REQUIRED"));
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.id || decoded.userId;

    const user = await User.findById(userId).select(
      "+role +status +emailVerified +subscription",
    );
    if (!user) {
      return next(new AppError("USER_NOT_FOUND"));
    }

    if (user.status === "suspended") {
      return next(new AppError("AUTH_ACCOUNT_SUSPENDED"));
    }

    // Normalisation du rôle et attachement de l'utilisateur à req.user
    req.user = {
      id: user._id.toString(),
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      role: user.role, // 'traveler', 'staff', 'admin'
      emailVerified: user.emailVerified,
      subscription: user.subscription,
      isPremium: Boolean(user.isPremium),
      status: user.status,
    };

    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return next(new AppError("AUTH_TOKEN_EXPIRED"));
    }
    return next(new AppError("AUTH_TOKEN_INVALID"));
  }
};

// Alias compatible avec les libellés de l'Excel
export const authenticate = authenticateJWT;

/**
 * Contrôle des rôles autorisés (admin hérite toujours des droits staff)
 * Mappe automatiquement 'user' vers 'traveler' pour respecter le schéma.
 */
export const requireRole = (...roles) => {
  const normalizedRoles = roles.map((r) => (r === "user" ? "traveler" : r));

  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError("AUTH_REQUIRED"));
    }

    const userRole = req.user.role;

    // Admin a tous les droits de staff et de traveler
    if (userRole === "admin") {
      return next();
    }

    // Staff a les droits staff et traveler
    if (userRole === "staff" && normalizedRoles.includes("staff")) {
      return next();
    }

    if (normalizedRoles.includes(userRole)) {
      return next();
    }

    return next(new AppError("FORBIDDEN"));
  };
};

/**
 * Contrôle d'accès aux fonctionnalités Premium (admin et staff exemptés)
 */
export const requirePremium = async (req, res, next) => {
  if (!req.user) {
    return next(new AppError("AUTH_REQUIRED"));
  }

  if (req.user.role === "admin" || req.user.role === "staff") {
    return next();
  }

  let isPremium = req.user.isPremium;
  if (typeof isPremium !== "boolean") {
    const user = await User.findById(req.user.id).select("isPremium status");
    if (!user) {
      return next(new AppError("USER_NOT_FOUND"));
    }
    if (user.status === "suspended") {
      return next(new AppError("AUTH_ACCOUNT_SUSPENDED"));
    }
    isPremium = Boolean(user.isPremium);
    req.user.isPremium = isPremium;
  }

  if (isPremium === true) {
    return next();
  }

  return next(new AppError("FORBIDDEN", [{ reason: "PREMIUM_REQUIRED" }]));
};

/**
 * Middleware vérifiant la présence et la validité d'un challenge MFA
 */
export const requireMFAChallenge = async (req, res, next) => {
  const challengeId = req.body?.challengeId || req.headers["x-challenge-id"];
  if (!challengeId) {
    return next(new AppError("MFA_CHALLENGE_NOT_FOUND"));
  }

  const challenge = await MfaChallenge.findOne({ challengeId });
  if (!challenge) {
    return next(new AppError("MFA_CHALLENGE_NOT_FOUND"));
  }

  if (challenge.used || challenge.expiresAt < new Date()) {
    return next(new AppError("MFA_EXPIRED"));
  }

  if (challenge.attempts >= 5) {
    return next(new AppError("MFA_MAX_ATTEMPTS"));
  }

  req.mfaChallenge = challenge;
  return next();
};

/**
 * Charge une déclaration (depuis Declaration ou FoundObject) et l'attache à req.declaration
 */
export const loadDeclaration = async (req, res, next) => {
  const id = req.params.id || req.params.declarationId;
  if (!id) {
    return next(new AppError("INVALID_ID"));
  }

  // Recherche dans Declaration (lost)
  let item = await Declaration.findById(id);
  let type = "lost";

  // Si non trouvé, recherche dans FoundObject (found)
  if (!item) {
    item = await FoundObject.findById(id);
    type = "found";
  }

  if (!item) {
    return next(new AppError("DECLARATION_NOT_FOUND"));
  }

  req.declaration = item;
  req.declarationType = type;
  return next();
};

/**
 * Autorise le propriétaire de la ressource ou les rôles spécifiés (staff/admin)
 */
export const authorizeOwnerOrRole = (...roles) => {
  const normalizedRoles = roles.map((r) => (r === "user" ? "traveler" : r));

  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError("AUTH_REQUIRED"));
    }

    // Admin et staff autorisés si listés
    if (
      req.user.role === "admin" ||
      (req.user.role === "staff" && normalizedRoles.includes("staff"))
    ) {
      return next();
    }

    const resourceOwnerId =
      req.declaration?.userId?.toString() ||
      req.declaration?.reportedBy?.toString() ||
      req.params.userId;

    if (resourceOwnerId && resourceOwnerId === req.user.id) {
      return next();
    }

    return next(new AppError("FORBIDDEN"));
  };
};

/**
 * Vérifie l'accès à un match ou à une opération de matching (propriétaire de la déclaration liée ou staff/admin)
 */
export const checkMatchAccess = async (req, res, next) => {
  if (!req.user) return next(new AppError("AUTH_REQUIRED"));
  if (req.user.role === "admin" || req.user.role === "staff") return next();

  const matchId = req.params.id || req.params.matchId;
  if (matchId) {
    const match = await Match.findById(matchId);
    if (!match) return next(new AppError("MATCH_NOT_FOUND"));

    const decl = await Declaration.findById(match.declarationId);
    if (!decl || decl.userId?.toString() !== req.user.id) {
      return next(new AppError("FORBIDDEN"));
    }

    req.match = match;
    return next();
  }

  // Pour /api/matches/run avec declarationIds dans le body
  if (req.body?.declarationIds && Array.isArray(req.body.declarationIds)) {
    for (const dId of req.body.declarationIds) {
      const decl = await Declaration.findById(dId);
      if (decl && decl.userId?.toString() !== req.user.id) {
        return next(new AppError("FORBIDDEN"));
      }
    }
    return next();
  }

  return next();
};

/**
 * Vérifie l'accès à la déclaration liée (directe ou via un matchId)
 */
export const verifyDeclarationAccess = async (req, res, next) => {
  if (!req.user) return next(new AppError("AUTH_REQUIRED"));
  if (req.user.role === "admin" || req.user.role === "staff") return next();

  const targetId = req.params.declarationId || req.params.id;
  if (!targetId) return next(new AppError("INVALID_ID"));

  // Tentative comme identifiant de déclaration directe
  const decl = await Declaration.findById(targetId);
  if (decl) {
    if (decl.userId?.toString() === req.user.id) {
      req.declaration = decl;
      return next();
    }
    return next(new AppError("FORBIDDEN"));
  }

  // Tentative comme identifiant de match
  const match = await Match.findById(targetId);
  if (match) {
    const parentDecl = await Declaration.findById(match.declarationId);
    if (parentDecl && parentDecl.userId?.toString() === req.user.id) {
      req.match = match;
      req.declaration = parentDecl;
      return next();
    }
    return next(new AppError("FORBIDDEN"));
  }

  return next(new AppError("DECLARATION_NOT_FOUND"));
};

/**
 * Middleware d'audit automatique des actions d'écriture (fire-and-forget, non bloquant)
 */
export const auditLog = (action) => {
  return (req, res, next) => {
    res.on("finish", async () => {
      // N'enregistre que si la requête a réussi (2xx ou 3xx)
      if (res.statusCode >= 200 && res.statusCode < 400 && req.user) {
        try {
          await AuditLog.create({
            actorId: req.user.id,
            action,
            targetType: req.baseUrl?.replace("/api/", "") || "unknown",
            targetId: req.params.id || req.body?.id || null,
            timestamp: new Date(),
            metadata: {
              ip: req.ip,
              method: req.method,
              url: req.originalUrl,
            },
          });
        } catch (err) {
          console.error("[auditLog] Erreur enregistrement log :", err.message);
        }
      }
    });
    return next();
  };
};

/**
 * Middleware de pagination standard Express
 */
export const paginate = (req, res, next) => {
  const page = Math.max(1, parseInt(req.query?.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query?.limit, 10) || 10));
  const skip = (page - 1) * limit;

  req.pagination = { page, limit, skip };
  return next();
};

/**
 * Validation de taille de fichier pour les uploads
 */
export const uploadLimit = (maxSize = 5 * 1024 * 1024) => {
  return (req, res, next) => {
    const contentLength = parseInt(req.headers["content-length"] || "0", 10);
    if (contentLength > maxSize) {
      return next(new AppError("FILE_TOO_LARGE"));
    }
    return next();
  };
};

/**
 * Validation de type MIME audio
 */
export const validateFileType = (req, res, next) => {
  const allowed = [
    "audio/webm",
    "audio/ogg",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/wave",
    "audio/x-wav",
    "audio/mp4",
    "audio/x-m4a",
    "audio/flac",
  ];
  const contentType = req.headers["content-type"] || "";
  if (
    !req.file &&
    !req.body?.transcript &&
    !allowed.some((t) => contentType.includes(t))
  ) {
    return next(new AppError("FILE_TYPE_NOT_ALLOWED"));
  }
  return next();
};

/**
 * Validation de type MIME image
 */
export const validateImageType = (req, res, next) => {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  const contentType = req.headers["content-type"] || "";
  if (!req.file && !allowed.some((t) => contentType.includes(t))) {
    return next(new AppError("FILE_TYPE_NOT_ALLOWED"));
  }
  return next();
};

export default {
  authenticateJWT,
  authenticate,
  requireRole,
  requirePremium,
  requireMFAChallenge,
  loadDeclaration,
  authorizeOwnerOrRole,
  checkMatchAccess,
  verifyDeclarationAccess,
  rateLimitAuth,
  rateLimitMFA,
  publicRateLimit,
  authenticatedRateLimit,
  mediaRateLimit,
  exportRateLimit,
  auditLog,
  paginate,
  uploadLimit,
  validateFileType,
  validateImageType,
};
