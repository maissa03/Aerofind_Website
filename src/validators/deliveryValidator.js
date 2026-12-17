import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour la création administrative d'une livraison liée à un dossier
 */
export const createDeliveryBodySchema = Joi.object({
  requestedBy: Joi.string().pattern(objectIdPattern).required(),
  address: Joi.object({
    line: Joi.string().trim().min(3).max(200).required(),
    city: Joi.string().trim().min(1).max(100).required(),
    postalCode: Joi.string().trim().min(2).max(20).required(),
  }).required(),
});

/**
 * Schéma de validation pour le listage des livraisons
 */
export const listDeliveriesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  status: Joi.string()
    .valid(
      "requested",
      "scheduled",
      "in_transit",
      "delivered",
      "failed",
      "cancelled"
    )
    .optional(),
  caseId: Joi.string().pattern(objectIdPattern).optional(),
  requestedBy: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour la mise à jour du statut d'une livraison
 */
export const updateDeliveryStatusBodySchema = Joi.object({
  status: Joi.string()
    .valid(
      "scheduled",
      "in_transit",
      "delivered",
      "failed",
      "cancelled"
    )
    .required(),
  scheduledAt: Joi.date().iso().optional(),
  deliveredAt: Joi.date().iso().optional(),
});

export default {
  createDeliveryBodySchema,
  listDeliveriesQuerySchema,
  updateDeliveryStatusBodySchema,
};
