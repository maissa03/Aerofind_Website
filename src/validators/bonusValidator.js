import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour l'attribution d'un bonus
 */
export const createBonusBodySchema = Joi.object({
  caseId: Joi.string().pattern(objectIdPattern).required(),
  userId: Joi.string().pattern(objectIdPattern).required(),
  amount: Joi.number().positive().required(),
});

/**
 * Schéma de validation pour la consultation des bonus
 */
export const listBonusesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  userId: Joi.string().pattern(objectIdPattern).optional(),
  caseId: Joi.string().pattern(objectIdPattern).optional(),
  status: Joi.string().valid("granted", "cancelled").optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

export default {
  createBonusBodySchema,
  listBonusesQuerySchema,
};
