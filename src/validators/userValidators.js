import Joi from "joi";
import { nameField, phoneField } from "./common.js";
export const updateProfileSchema = Joi.object({
  name: nameField,
  fullName: nameField,
  phone: phoneField,
  email: Joi.string().trim().email({ tlds: false }),
}).min(1);

export const historyQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  type: Joi.string()
    .valid("declaration", "match", "claim", "all")
    .default("all"),
});

export const upgradePremiumSchema = Joi.object({
  plan: Joi.string().valid("premium").default("premium"),
}).optional();
