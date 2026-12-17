import Joi from "joi";

/**
 * Schéma de validation pour les plages temporelles d'analyse
 */
export const dateRangeQuerySchema = Joi.object({
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour l'analyse temporelle des objets perdus / trouvés
 */
export const lostFoundAnalyticsQuerySchema = Joi.object({
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
  groupBy: Joi.string().valid("day", "week", "month").default("day"),
});

export default {
  dateRangeQuerySchema,
  lostFoundAnalyticsQuerySchema,
};
