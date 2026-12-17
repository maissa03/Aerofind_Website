import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour le listage des emplacements de stockage
 */
export const listStorageLocationsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  airportId: Joi.string().pattern(objectIdPattern).optional(),
  type: Joi.string().valid("office", "locker").optional(),
  isAvailable: Joi.boolean().optional(),
});

/**
 * Schéma de validation pour modifier la disponibilité d'un emplacement
 */
export const updateAvailabilityBodySchema = Joi.object({
  isAvailable: Joi.boolean().required(),
});

export default {
  listStorageLocationsQuerySchema,
  updateAvailabilityBodySchema,
};
