import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour le listage des dossiers de restitution
 */
export const listCasesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  status: Joi.string()
    .valid("open", "approved", "ready_for_pickup", "closed", "cancelled")
    .optional(),
  airportId: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour la transition de statut d'un dossier
 */
export const updateCaseStatusBodySchema = Joi.object({
  status: Joi.string()
    .valid("approved", "ready_for_pickup", "closed", "cancelled")
    .required(),
});

export default {
  listCasesQuerySchema,
  updateCaseStatusBodySchema,
};
