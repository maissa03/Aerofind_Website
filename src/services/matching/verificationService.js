import VerificationRequest from "../../models/VerificationRequest.js";
import Match from "../../models/Match.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Service de Vérification de Propriété (Binôme 3)
 */

/**
 * Créer une demande de vérification de propriété
 */
export const requestVerification = async (matchId, {
  method = "secure_questions",
  message = "Merci de confirmer certains détails non publics.",
  expiresInHours = 48,
  questions,
  user,
}) => {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  // Questions par défaut sécurisées ne divulguant aucun détail confidentiel
  const defaultQuestions = [
    {
      questionId: "q1",
      text: "Pouvez-vous décrire un détail ou signe distinctif non visible de l'objet (marque, rayure, accessoire) ?",
      type: "text",
    },
    {
      questionId: "q2",
      text: "Quel est le contenu interne précis ou les caractéristiques non publiques de l'objet ?",
      type: "text",
    },
  ];

  const assignedQuestions = questions && questions.length > 0 ? questions : defaultQuestions;
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

  const verification = await VerificationRequest.create({
    matchId: match._id,
    declarationId: match.declarationId,
    foundObjectId: match.foundObjectId,
    method,
    message,
    questions: assignedQuestions,
    status: "requested",
    reviewStatus: "pending",
    expiresAt,
  });

  return {
    verificationId: verification._id.toString(),
    status: "requested",
    expiresAt: verification.expiresAt.toISOString(),
  };
};

/**
 * Soumettre les réponses à une demande de vérification de propriété
 */
export const submitVerificationResponse = async (matchId, { verificationId, answers, user }) => {
  const verification = await VerificationRequest.findById(verificationId);
  if (!verification || verification.matchId.toString() !== matchId.toString()) {
    throw new AppError("VERIFICATION_NOT_FOUND");
  }

  // Vérifier si la demande a expiré
  if (verification.expiresAt < new Date()) {
    verification.status = "expired";
    await verification.save();
    throw new AppError("VERIFICATION_EXPIRED");
  }

  // Vérifier si une réponse a déjà été enregistrée
  if (verification.status === "submitted" || (verification.answers && verification.answers.length > 0)) {
    throw new AppError("VERIFICATION_ALREADY_ANSWERED");
  }

  // Enregistrement des réponses de vérification
  verification.answers = answers.map((a) => ({
    questionId: a.questionId,
    answer: a.answer,
    answeredAt: new Date(),
  }));

  verification.status = "submitted";
  verification.reviewStatus = "staff_review";
  await verification.save();

  return {
    verificationId: verification._id.toString(),
    status: "submitted",
    nextStep: "staff_review",
  };
};

/**
 * Consulter l'état d'une vérification pour un match
 */
export const getVerificationStatus = async (matchId) => {
  const verification = await VerificationRequest.findOne({ matchId })
    .sort({ createdAt: -1 })
    .lean();

  if (!verification) {
    throw new AppError("VERIFICATION_NOT_FOUND");
  }

  return {
    matchId: matchId.toString(),
    verification: {
      id: verification._id.toString(),
      status: verification.status,
      reviewStatus: verification.reviewStatus,
    },
  };
};

export default {
  requestVerification,
  submitVerificationResponse,
  getVerificationStatus,
};
