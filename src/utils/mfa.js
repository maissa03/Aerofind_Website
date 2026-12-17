import crypto from "crypto";
import MfaChallenge from "../models/mfa_challenges.js";
import transporter from "../config/email.js";

/**
 * Génère et envoie un code OTP MFA à 6 chiffres par email
 */
export const sendMfaCode = async (user) => {
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = crypto.createHash("sha256").update(code).digest("hex");

  // Invalider les anciens défis non utilisés
  await MfaChallenge.updateMany(
    { userId: user._id, used: false },
    { $set: { used: true } },
  );

  const challengeId = crypto.randomUUID();

  await MfaChallenge.create({
    userId: user._id,
    challengeId,
    codeHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // Expiration 5 minutes (300 secondes)
    attempts: 0,
    used: false,
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "AeroFind <security@resend.dev>",
    to: user.email,
    subject: "Code de connexion MFA - AeroFind",
    text: `Votre code de connexion AeroFind est : ${code}. Il expire dans 5 minutes.`,
    html: `
      <h2>Connexion à AeroFind</h2>
      <p>Votre code de vérification est :</p>
      <h1 style="letter-spacing: 6px;">${code}</h1>
      <p>Ce code expire dans 5 minutes.</p>
      <p>Si vous n'êtes pas à l'origine de cette connexion, ignorez cet email.</p>
    `,
  });

  return { challengeId, code };
};
