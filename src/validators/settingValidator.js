import Joi from "joi";

/**
 * Schéma de validation pour la mise à jour des paramètres système
 */
export const updateSettingBodySchema = Joi.object({
  retentionDays: Joi.number().integer().min(1).max(365).optional(),
  matchingThreshold: Joi.number().min(0).max(1).optional(),
  bonusMaxAmount: Joi.number().min(0).optional(),
  restitutionDeliveryFees: Joi.object({
    amount: Joi.number().min(0).optional(),
    currency: Joi.string().uppercase().length(3).optional(),
  }).optional(),
}).min(1);

export default {
  updateSettingBodySchema,
};
