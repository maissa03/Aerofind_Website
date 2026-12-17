import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour le filtrage des journaux d'audit
 */
export const listAuditLogsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  actorId: Joi.string().pattern(objectIdPattern).optional(),
  action: Joi.string().trim().max(100).optional(),
  targetType: Joi.string().trim().max(100).optional(),
  targetId: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

export default {
  listAuditLogsQuerySchema,
};
