import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import EmailVerification from "../models/EmailVerification.js";
import MfaChallenge from "../models/mfa_challenges.js";
import PasswordReset from "../models/PasswordReset.js";
import RefreshToken from "../models/RefreshToken.js";
import { AppError } from "../utils/AppError.js";
import { sendVerificationCode } from "../utils/emailVerification.js";
import { sendMfaCode } from "../utils/mfa.js";
import transporter from "../config/email.js";

const JWT_SECRET = process.env.JWT_SECRET || "aerofind_jwt_secret_dev_key";

/**
 * Inscription d'un nouvel utilisateur (voyageur)
 * POST /api/auth/register
 */
export const register = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Inscription d\'un nouvel utilisateur (voyageur)'
     #swagger.description = 'Création d\'un nouveau compte voyageur et envoi d\'un code de vérification par email.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['name', 'email', 'password', 'phone'],
             properties: {
               name: { type: 'string', example: 'Arij Guizani' },
               email: { type: 'string', example: 'voyageur@aerofind.tn' },
               password: { type: 'string', example: 'Aerofind2026!' },
               phone: { type: 'string', example: '+21620123456' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Compte créé avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[409] = { description: 'USER_EMAIL_ALREADY_EXISTS : Cette adresse email est déjà utilisée' }
  */
  const { name, email, password, phone } = req.validated.body;

  // 1. Vérifier l'unicité de l'adresse email
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("USER_EMAIL_ALREADY_EXISTS");
  }

  // 2. Hacher le mot de passe
  const passwordHash = await bcrypt.hash(password, 10);

  // 3. Créer l'utilisateur avec rôle traveler et emailVerified false
  const user = await User.create({
    fullName: name,
    email,
    passwordHash,
    phone,
    role: "traveler",
    emailVerified: false,
    status: "active",
  });

  // 4. Envoyer le code de vérification email
  await sendVerificationCode(user);

  // Réponse conforme à l'Excel
  return res.status(201).json({
    message: "Compte créé. Vérifiez votre adresse email.",
  });
};

/**
 * Vérification de l'adresse email par code OTP
 * POST /api/auth/verify-email
 */
export const verifyEmail = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Vérification de l\'adresse email'
     #swagger.description = 'Validation de l\'adresse email avec le code OTP à 6 chiffres reçu.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['email', 'code'],
             properties: {
               email: { type: 'string', example: 'voyageur@aerofind.tn' },
               code: { type: 'string', example: '123456' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Email vérifié avec succès' }
     #swagger.responses[400] = { description: 'VERIFICATION_CODE_INVALID / EXPIRED : Code invalide ou expiré' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
  */
  const { email, code } = req.validated.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  if (user.emailVerified) {
    return res.status(200).json({
      message: "Adresse email vérifiée avec succès.",
      emailVerified: true,
    });
  }

  // Recherche du code de vérification actif
  const verification = await EmailVerification.findOne({
    userId: user._id,
    used: false,
  }).select("+codeHash");

  if (!verification || verification.expiresAt < new Date()) {
    throw new AppError("VERIFICATION_CODE_EXPIRED");
  }

  if (verification.attempts >= 5) {
    throw new AppError("MFA_MAX_ATTEMPTS");
  }

  const codeHash = crypto.createHash("sha256").update(code).digest("hex");
  if (codeHash !== verification.codeHash) {
    verification.attempts += 1;
    await verification.save();
    throw new AppError("VERIFICATION_CODE_INVALID");
  }

  // Marquer le code comme utilisé et valider l'utilisateur
  verification.used = true;
  await verification.save();

  user.emailVerified = true;
  await user.save();

  return res.status(200).json({
    message: "Adresse email vérifiée avec succès.",
    emailVerified: true,
  });
};

/**
 * Renvoi du code de vérification email (avec respect d'un cooldown de 60s)
 * POST /api/auth/resend-verification
 */
export const resendVerification = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Renvoyer le code de vérification email'
     #swagger.description = 'Génération et nouvel envoi d\'un code de validation si le précédent a expiré.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['email'],
             properties: {
               email: { type: 'string', example: 'voyageur@aerofind.tn' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Code de vérification renvoyé' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Email invalide' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
     #swagger.responses[429] = { description: 'VERIFICATION_COOLDOWN : Veuillez patienter avant de redemander un code' }
  */
  const { email } = req.validated.body;

  const user = await User.findOne({ email });
  if (!user) {
    // Réponse neutre pour éviter le recensement d'adresses email
    return res.status(200).json({
      message: "Nouveau code de vérification envoyé.",
    });
  }

  if (user.emailVerified) {
    return res.status(200).json({
      message: "Adresse email déjà vérifiée.",
      emailVerified: true,
    });
  }

  const lastVerification = await EmailVerification.findOne({
    userId: user._id,
  }).sort({ createdAt: -1 });

  // Cooldown de 60 secondes entre deux demandes
  if (lastVerification && Date.now() - new Date(lastVerification.createdAt).getTime() < 60 * 1000) {
    throw new AppError("VERIFICATION_COOLDOWN");
  }

  await sendVerificationCode(user);

  return res.status(200).json({
    message: "Nouveau code de vérification envoyé.",
  });
};

/**
 * Première phase de connexion : vérification mot de passe et déclenchement MFA
 * POST /api/auth/login
 */
export const login = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Connexion utilisateur'
     #swagger.description = 'Authentification par email et mot de passe. Renvoie soit des tokens JWT soit un challenge MFA.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['email', 'password'],
             properties: {
               email: { type: 'string', example: 'voyageur@aerofind.tn' },
               password: { type: 'string', example: 'Aerofind2026!' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Connexion réussie ou challenge MFA requis' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_INVALID_CREDENTIALS : Identifiants invalides' }
     #swagger.responses[403] = { description: 'AUTH_EMAIL_NOT_VERIFIED / AUTH_ACCOUNT_SUSPENDED : Accès restreint' }
  */
  const { email, password } = req.validated.body;

  const user = await User.findOne({ email }).select(
    "+passwordHash +role +status +emailVerified"
  );

  if (!user) {
    throw new AppError("AUTH_INVALID_CREDENTIALS");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError("AUTH_INVALID_CREDENTIALS");
  }

  if (user.status === "suspended") {
    throw new AppError("AUTH_ACCOUNT_SUSPENDED");
  }

  if (!user.emailVerified) {
    throw new AppError("AUTH_EMAIL_NOT_VERIFIED");
  }

  // Génération du challenge MFA et envoi de l'OTP
  const { challengeId } = await sendMfaCode(user);

  return res.status(200).json({
    message: "Un code de vérification a été envoyé.",
    challengeId,
    mfaRequired: true,
    expiresIn: 300,
  });
};

/**
 * Seconde phase de connexion : validation du code MFA et émission des tokens
 * POST /api/auth/mfa/verify
 */
export const verifyMfa = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Vérification du code MFA'
     #swagger.description = 'Validation du challenge MFA par code OTP pour finaliser la connexion.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['challengeId', 'code'],
             properties: {
               challengeId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
               code: { type: 'string', example: '654321' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Authentification MFA réussie et remise des tokens JWT' }
     #swagger.responses[400] = { description: 'MFA_INVALID_CODE / MFA_EXPIRED : Code erroné ou expiré' }
     #swagger.responses[404] = { description: 'MFA_CHALLENGE_NOT_FOUND : Challenge inexistant' }
     #swagger.responses[429] = { description: 'MFA_MAX_ATTEMPTS : Nombre maximal de tentatives dépassé' }
  */
  const { code } = req.validated.body;
  const challenge = req.mfaChallenge; // Injecté par requireMFAChallenge

  const codeHash = crypto.createHash("sha256").update(code).digest("hex");

  // Récupérer le challenge avec son hash
  const challengeWithSecret = await MfaChallenge.findById(challenge._id).select("+codeHash");

  if (!challengeWithSecret || codeHash !== challengeWithSecret.codeHash) {
    challenge.attempts += 1;
    await challenge.save();

    if (challenge.attempts >= 5) {
      throw new AppError("MFA_MAX_ATTEMPTS");
    }
    throw new AppError("MFA_INVALID_CODE");
  }

  // Marquer le challenge comme consommé
  challenge.used = true;
  await challenge.save();

  const user = await User.findById(challenge.userId);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // 1. Émission de l'Access Token (durée : 15 minutes = 900s)
  const accessToken = jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "15m" }
  );

  // 2. Émission et enregistrement du Refresh Token (rotation sécurisée)
  const rawRefreshToken = crypto.randomBytes(40).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawRefreshToken).digest("hex");

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 jours
  });

  return res.status(200).json({
    message: "Authentification réussie.",
    accessToken,
    tokenType: "Bearer",
    expiresIn: 900,
    refreshToken: rawRefreshToken,
  });
};

/**
 * Renvoyer un nouveau code OTP MFA pour un challenge existant
 * POST /api/auth/mfa/resend
 */
export const resendMfa = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Renvoyer le code MFA'
     #swagger.description = 'Nouvel envoi du code de double facteur sur le canal configuré.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['challengeId'],
             properties: {
               challengeId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Nouveau code MFA envoyé' }
     #swagger.responses[400] = { description: 'MFA_EXPIRED : Challenge expiré' }
     #swagger.responses[404] = { description: 'MFA_CHALLENGE_NOT_FOUND : Challenge inexistant' }
  */
  const challenge = req.mfaChallenge;

  // Invalider l'ancien challenge
  challenge.used = true;
  await challenge.save();

  const user = await User.findById(challenge.userId);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  const { challengeId } = await sendMfaCode(user);

  return res.status(200).json({
    message: "Un nouveau code a été envoyé.",
    challengeId,
    expiresIn: 300,
  });
};

/**
 * Demande de réinitialisation de mot de passe oublié
 * POST /api/auth/forgot-password
 */
export const forgotPassword = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Demande de réinitialisation de mot de passe'
     #swagger.description = 'Envoi d\'un lien de réinitialisation sécurisé avec token temporaire par email.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['email'],
             properties: {
               email: { type: 'string', example: 'voyageur@aerofind.tn' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Email de réinitialisation envoyé si le compte existe' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Format d\'email invalide' }
  */
  const { email } = req.validated.body;

  const user = await User.findOne({ email });

  if (user && user.status !== "suspended") {
    const rawResetToken = crypto.randomBytes(32).toString("hex");
    const codeHash = crypto.createHash("sha256").update(rawResetToken).digest("hex");

    // Supprimer les anciens tokens de réinitialisation non utilisés
    await PasswordReset.deleteMany({ email: user.email, used: false });

    // Enregistrer le token avec validité 1 heure (3600s)
    await PasswordReset.create({
      email: user.email,
      codeHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || "AeroFind <security@resend.dev>",
      to: user.email,
      subject: "Réinitialisation de mot de passe - AeroFind",
      text: `Votre jeton de réinitialisation est : ${rawResetToken}. Il expire dans 1 heure.`,
      html: `
        <h2>Réinitialisation de mot de passe</h2>
        <p>Vous avez demandé la réinitialisation de votre mot de passe AeroFind.</p>
        <p>Votre jeton de réinitialisation est :</p>
        <code style="background: #f4f4f4; padding: 6px 12px; font-size: 16px;">${rawResetToken}</code>
        <p>Ce jeton expire dans 1 heure.</p>
        <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
      `,
    });
  }

  // Même réponse dans tous les cas pour protéger la vie privée des utilisateurs
  return res.status(200).json({
    message: "Si l'adresse email existe, un lien de réinitialisation a été envoyé.",
  });
};

/**
 * Réinitialisation effective du mot de passe avec le jeton
 * POST /api/auth/reset-password
 */
export const resetPassword = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Réinitialiser le mot de passe'
     #swagger.description = 'Définition d\'un nouveau mot de passe à l\'aide du token reçu par email.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['token', 'newPassword'],
             properties: {
               token: { type: 'string', example: 'a1b2c3d4e5f678901234567890abcdef' },
               newPassword: { type: 'string', example: 'NouveauPass2026!' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Mot de passe réinitialisé avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR / Token invalide ou expiré' }
  */
  const { token, newPassword } = req.validated.body;

  const codeHash = crypto.createHash("sha256").update(token).digest("hex");

  const resetRecord = await PasswordReset.findOne({
    codeHash,
    used: false,
  }).select("+codeHash");

  if (!resetRecord || resetRecord.expiresAt < new Date()) {
    throw new AppError("VERIFICATION_CODE_EXPIRED");
  }

  const user = await User.findOne({ email: resetRecord.email });
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Mettre à jour le mot de passe
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  // Marquer le jeton comme utilisé
  resetRecord.used = true;
  await resetRecord.save();

  // Révoquer tous les refresh tokens existants de cet utilisateur (sécurité)
  await RefreshToken.updateMany({ userId: user._id }, { $set: { revoked: true } });

  return res.status(200).json({
    message: "Mot de passe réinitialisé avec succès.",
  });
};

/**
 * Renouvellement de l'Access Token via Refresh Token (avec rotation)
 * POST /api/auth/refresh
 */
export const refresh = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Renouveler le token JWT d\'accès'
     #swagger.description = 'Échange d\'un Refresh Token valide contre un nouvel Access Token JWT.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['refreshToken'],
             properties: {
               refreshToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Nouveaux tokens JWT générés' }
     #swagger.responses[401] = { description: 'AUTH_REFRESH_TOKEN_INVALID : Refresh token invalide ou révoqué' }
  */
  const { refreshToken } = req.validated.body;

  const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

  const tokenDoc = await RefreshToken.findOne({ tokenHash });

  if (!tokenDoc || tokenDoc.expiresAt < new Date()) {
    throw new AppError("AUTH_REFRESH_TOKEN_INVALID");
  }

  // Si le token est déjà révoqué : tentative de réutilisation détectée !
  // Révocation immédiate de toute la famille de tokens pour cet utilisateur
  if (tokenDoc.revoked) {
    await RefreshToken.updateMany({ userId: tokenDoc.userId }, { $set: { revoked: true } });
    throw new AppError("AUTH_REFRESH_TOKEN_INVALID");
  }

  const user = await User.findById(tokenDoc.userId);
  if (!user || user.status === "suspended") {
    throw new AppError("AUTH_ACCOUNT_SUSPENDED");
  }

  // Rotation : invalider l'ancien token
  const newRawRefreshToken = crypto.randomBytes(40).toString("hex");
  const newTokenHash = crypto.createHash("sha256").update(newRawRefreshToken).digest("hex");

  tokenDoc.revoked = true;
  tokenDoc.replacedByToken = newTokenHash;
  await tokenDoc.save();

  // Créer le nouveau Refresh Token
  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  // Créer le nouvel Access Token
  const accessToken = jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "15m" }
  );

  return res.status(200).json({
    accessToken,
    tokenType: "Bearer",
    expiresIn: 900,
    refreshToken: newRawRefreshToken,
  });
};

/**
 * Déconnexion : révocation du Refresh Token
 * POST /api/auth/logout
 */
export const logout = async (req, res) => {
  /* #swagger.tags = ['Auth']
     #swagger.summary = 'Déconnexion'
     #swagger.description = 'Révocation du Refresh Token pour clôturer la session.'
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['refreshToken'],
             properties: {
               refreshToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Déconnexion effectuée avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Refresh token requis' }
  */
  const { refreshToken } = req.validated.body;

  const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

  await RefreshToken.updateOne({ tokenHash }, { $set: { revoked: true } });

  return res.status(200).json({
    message: "Déconnexion réussie.",
  });
};
