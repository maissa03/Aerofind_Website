import crypto from "crypto";
import EmailVerification from "../models/EmailVerification.js";
import transporter from "../config/email.js";

/**
 * Génère et envoie un code de vérification email à 6 chiffres
 */
export const sendVerificationCode = async (user) => {
  const code = crypto.randomInt(100000, 1000000).toString();
  const codeHash = crypto.createHash("sha256").update(code).digest("hex");

  // Invalider les anciens codes non utilisés pour cet utilisateur
  await EmailVerification.deleteMany({
    userId: user._id,
    used: false,
  });

  // Nouveau code valide 10 minutes
  await EmailVerification.create({
    userId: user._id,
    codeHash,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "AeroFind <onboarding@resend.dev>",
    to: user.email,
    subject: "Vérification de votre adresse email - AeroFind",
    text: `Votre code de vérification AeroFind est : ${code}. Il expire dans 10 minutes.`,
    html: `
      <h2>Bienvenue sur AeroFind !</h2>
      <p>Voici votre code de vérification :</p>
      <h1 style="letter-spacing: 6px;">${code}</h1>
      <p>Ce code expire dans <strong>10 minutes</strong>.</p>
      <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>
    `,
  });

  return { code };
};
