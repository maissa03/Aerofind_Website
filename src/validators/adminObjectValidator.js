import Joi from "joi";
import { objectIdPattern } from "./common.js";

/**
 * Schéma de validation pour le listage des déclarations d'objets perdus
 */
export const listLostObjectsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  search: Joi.string().trim().max(100).optional(),
  status: Joi.string()
    .valid("open", "matching", "resolved", "closed", "cancelled")
    .optional(),
  airportId: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour la mise à jour d'un objet perdu (modération admin/staff)
 */
export const updateLostObjectBodySchema = Joi.object({
  item: Joi.object({
    category: Joi.string().trim().min(1).max(100).optional(),
    description: Joi.string().trim().min(1).max(1000).optional(),
    brand: Joi.string().trim().max(100).allow("").optional(),
    colors: Joi.array().items(Joi.string().trim()).optional(),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).optional(),
  }).optional(),
  location: Joi.object({
    airportId: Joi.string().pattern(objectIdPattern).optional(),
    terminal: Joi.string().trim().allow("").optional(),
    zone: Joi.string().trim().allow("").optional(),
  }).optional(),
  lostAt: Joi.date().iso().optional(),
  flightNumber: Joi.string().trim().max(20).allow("").optional(),
}).min(1);

/**
 * Schéma de validation pour le listage des objets trouvés
 */
export const listFoundObjectsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  search: Joi.string().trim().max(100).optional(),
  status: Joi.string()
    .valid("reported", "stored", "claimed", "returned", "cancelled")
    .optional(),
  airportId: Joi.string().pattern(objectIdPattern).optional(),
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
});

/**
 * Schéma de validation pour la création administrative d'un objet trouvé
 */
export const createFoundObjectBodySchema = Joi.object({
  item: Joi.object({
    category: Joi.string().trim().min(1).max(100).required(),
    description: Joi.string().trim().min(1).max(1000).required(),
    brand: Joi.string().trim().max(100).allow("").optional(),
    colors: Joi.array().items(Joi.string().trim()).optional(),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).optional(),
  }).required(),
  foundLocation: Joi.object({
    airportId: Joi.string().pattern(objectIdPattern).optional(),
    terminal: Joi.string().trim().allow("").optional(),
    zone: Joi.string().trim().allow("").optional(),
  }).required(),
  foundAt: Joi.date().iso().required(),
  storageLocation: Joi.object({
    type: Joi.string().valid("locker", "office", "other").optional(),
    code: Joi.string().trim().allow("").optional(),
  }).optional(),
  reportedBy: Joi.string().pattern(objectIdPattern).optional(),
});

/**
 * Schéma de validation pour la mise à jour d'un objet trouvé (modération admin/staff)
 */
export const updateFoundObjectBodySchema = Joi.object({
  item: Joi.object({
    category: Joi.string().trim().min(1).max(100).optional(),
    description: Joi.string().trim().min(1).max(1000).optional(),
    brand: Joi.string().trim().max(100).allow("").optional(),
    colors: Joi.array().items(Joi.string().trim()).optional(),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).optional(),
  }).optional(),
  foundLocation: Joi.object({
    airportId: Joi.string().pattern(objectIdPattern).optional(),
    terminal: Joi.string().trim().allow("").optional(),
    zone: Joi.string().trim().allow("").optional(),
  }).optional(),
  foundAt: Joi.date().iso().optional(),
  storageLocation: Joi.object({
    type: Joi.string().valid("locker", "office", "other").optional(),
    code: Joi.string().trim().allow("").optional(),
  }).optional(),
}).min(1);

export default {
  listLostObjectsQuerySchema,
  updateLostObjectBodySchema,
  listFoundObjectsQuerySchema,
  createFoundObjectBodySchema,
  updateFoundObjectBodySchema,
};
