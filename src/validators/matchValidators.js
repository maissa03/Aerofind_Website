import Joi from "joi";
import { objectIdPattern } from "./common.js";

const objectIdValidator = Joi.string()
  .pattern(objectIdPattern)
  .messages({ "string.pattern.base": "INVALID_ID" });

/**
 * Validation pour POST /api/matches/run
 */
export const runMatchesSchema = Joi.object({
  declarationIds: Joi.array().items(objectIdValidator).min(1).optional(),
  mode: Joi.string().valid("incremental", "full").default("incremental"),
  limit: Joi.number().integer().min(1).max(500).default(100),
});

/**
 * Validation pour GET /api/matches (query)
 */
export const listMatchesQuerySchema = Joi.object({
  status: Joi.string()
    .valid("pending", "suggested", "confirmed", "accepted", "rejected")
    .optional(),
  declarationId: objectIdValidator.optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

/**
 * Validation pour POST /api/matches/:id/recalculate
 */
export const recalculateMatchSchema = Joi.object({
  reason: Joi.string().trim().required(),
  changedFields: Joi.array().items(Joi.string().trim()).optional(),
  force: Joi.boolean().default(false),
});

/**
 * Validation pour POST /api/matches/:id/accept
 */
export const acceptMatchSchema = Joi.object({
  comment: Joi.string().trim().allow("").optional(),
  confirmed: Joi.boolean().valid(true).required(),
});

/**
 * Validation pour POST /api/matches/:id/reject
 */
export const rejectMatchSchema = Joi.object({
  reasonCode: Joi.string().trim().required(),
  comment: Joi.string().trim().allow("").optional(),
});

/**
 * Validation pour POST /api/matches/:id/feedback
 */
export const matchFeedbackSchema = Joi.object({
  rating: Joi.string().valid("correct", "incorrect", "neutral").required(),
  reasonCode: Joi.string().trim().required(),
  comment: Joi.string().trim().allow("").optional(),
});

/**
 * Validation pour POST /api/matches/:id/verification-request
 */
export const verificationRequestSchema = Joi.object({
  method: Joi.string()
    .valid("secure_questions", "document_upload", "in_person")
    .default("secure_questions"),
  message: Joi.string().trim().allow("").optional(),
  expiresInHours: Joi.number().min(1).max(168).default(48),
  questions: Joi.array()
    .items(
      Joi.object({
        questionId: Joi.string().required(),
        text: Joi.string().required(),
        type: Joi.string().default("text"),
      })
    )
    .optional(),
});

/**
 * Validation pour POST /api/matches/:id/verification-response
 */
export const verificationResponseSchema = Joi.object({
  verificationId: objectIdValidator.required(),
  answers: Joi.array()
    .items(
      Joi.object({
        questionId: Joi.string().required(),
        answer: Joi.string().trim().required(),
      })
    )
    .min(1)
    .required(),
});

/**
 * Validation pour POST /api/premium/chat/sessions
 */
export const createChatSessionSchema = Joi.object({
  declarationId: objectIdValidator.required(),
  language: Joi.string().valid("fr", "en").default("fr"),
  channel: Joi.string().valid("web", "mobile").default("web"),
});

/**
 * Validation pour POST /api/premium/chat/sessions/:sessionId/messages
 */
export const chatMessageSchema = Joi.object({
  questionId: Joi.string().required(),
  answer: Joi.string().trim().required(),
  clientMessageId: Joi.string().trim().optional(),
});

/**
 * Validation pour POST /api/premium/chat/sessions/:sessionId/complete
 */
export const completeChatSchema = Joi.object({
  confirm: Joi.boolean().valid(true).required(),
  consentToUseForMatching: Joi.boolean().required(),
});

/**
 * Validation pour POST /api/declarations/:id/location-predictions
 */
export const locationPredictionSchema = Joi.object({
  signals: Joi.object({
    lastSeenAt: Joi.date().iso().optional(),
    lastSeenZone: Joi.string().trim().allow("").optional(),
    route: Joi.array().items(Joi.string().trim()).optional(),
    answers: Joi.object().optional(),
  }).required(),
  historyWindowDays: Joi.number().integer().min(1).max(365).default(90),
});

/**
 * Validation pour POST /api/declarations/:id/location-predictions/:predictionId/feedback
 */
export const predictionFeedbackSchema = Joi.object({
  actualZoneId: Joi.string().trim().required(),
  feedback: Joi.string().trim().optional(),
  comment: Joi.string().trim().allow("").optional(),
});

/**
 * Validation pour POST /api/declarations/:id/matches/premium-recalculate
 */
export const premiumRecalculateSchema = Joi.object({
  predictionId: objectIdValidator.required(),
  zoneWeight: Joi.number().min(0).max(1).default(0.35),
  includeExplanation: Joi.boolean().default(true),
});

export default {
  runMatchesSchema,
  listMatchesQuerySchema,
  recalculateMatchSchema,
  acceptMatchSchema,
  rejectMatchSchema,
  matchFeedbackSchema,
  verificationRequestSchema,
  verificationResponseSchema,
  createChatSessionSchema,
  chatMessageSchema,
  completeChatSchema,
  locationPredictionSchema,
  predictionFeedbackSchema,
  premiumRecalculateSchema,
};
