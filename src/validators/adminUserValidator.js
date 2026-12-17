import Joi from "joi";
import { nameField, phoneField } from "./common.js";
/* Schéma de validation pour la pagination et le filtrage des utilisateurs
 */
export const listUsersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  search: Joi.string().trim().max(100).optional(),
  role: Joi.string().valid("traveler", "staff", "admin").optional(),
  status: Joi.string().valid("active", "suspended").optional(),
});

/**
 * Schéma de validation pour la mise à jour administrative d'un utilisateur
 */
export const updateUserBodySchema = Joi.object({
  email: Joi.string().email().optional(),
  fullName: nameField.optional(),
  phone: phoneField.optional(),
  role: Joi.string().valid("traveler", "staff", "admin").optional(),
}).min(1);

export default {
  listUsersQuerySchema,
  updateUserBodySchema,
};
