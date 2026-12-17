import Joi from "joi";

export const publicOverviewQuerySchema = Joi.object({}).options({
  abortEarly: false,
  convert: true,
  allowUnknown: false,
});

export const publicItemsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  type: Joi.string()
    .valid("lost", "found", "all", "LOST", "FOUND", "ALL")
    .default("all"),
  airportId: Joi.string().trim().max(100).optional(),
  category: Joi.string().trim().max(100).optional(),
  color: Joi.string().trim().max(50).optional(),
  q: Joi.string().trim().min(1).max(100).optional(),
}).options({
  abortEarly: false,
  convert: true,
  allowUnknown: false,
});

export default {
  publicOverviewQuerySchema,
  publicItemsQuerySchema,
};
