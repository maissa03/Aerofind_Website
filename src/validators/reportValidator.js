import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour la création d'un signalement
 */
export const createReportBodySchema = Joi.object({
  targetType: Joi.string()
    .valid("user", "declaration", "found_object", "claim")
    .required(),
  targetId: Joi.string().pattern(objectIdPattern).required(),
  reason: Joi.string().trim().min(3).max(1000).required(),
});

/**
 * Schéma de validation pour le listage des signalements (admin/staff)
 */
export const listReportsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  status: Joi.string()
    .valid("open", "under_review", "resolved", "dismissed")
    .optional(),
  targetType: Joi.string()
    .valid("user", "declaration", "found_object", "claim")
    .optional(),
  reporterId: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour la mise à jour du statut d'un signalement
 */
export const updateReportStatusBodySchema = Joi.object({
  status: Joi.string()
    .valid("under_review", "resolved", "dismissed")
    .required(),
});

export default {
  createReportBodySchema,
  listReportsQuerySchema,
  updateReportStatusBodySchema,
};
