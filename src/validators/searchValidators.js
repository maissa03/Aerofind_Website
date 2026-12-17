import Joi from "joi";
import { flightNumberPattern } from "./common.js";

/**
 * Schéma de validation pour la recherche basique (GET /api/search/declarations)
 */
export const searchDeclarationsQuerySchema = Joi.object({
  type: Joi.string()
    .valid("lost", "found", "LOST", "FOUND", "all", "ALL")
    .optional(),
  airportId: Joi.string().trim().max(100).optional(),
  zoneId: Joi.string().trim().max(100).optional(),
  category: Joi.string().trim().max(100).optional(),
  color: Joi.string().trim().max(50).optional(),
  brand: Joi.string().trim().max(100).optional(),
  status: Joi.string().trim().max(50).optional(),
  flightNumber: Joi.string().pattern(flightNumberPattern).optional(),
  flightDate: Joi.date().iso().optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
  q: Joi.string().min(2).max(100).trim().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  sort: Joi.string()
    .valid("-createdAt", "createdAt", "-date", "date", "relevance")
    .default("-createdAt"),
  cursor: Joi.string().trim().optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma de validation pour la recherche avancée (POST /api/search/advanced)
 */
export const advancedSearchBodySchema = Joi.object({
  type: Joi.string()
    .valid("lost", "found", "LOST", "FOUND", "all", "ALL")
    .optional(),
  airportId: Joi.string().trim().max(100).optional(),
  zoneId: Joi.string().trim().max(100).optional(),
  zoneIds: Joi.array().items(Joi.string().trim().max(100)).max(20).optional(),
  category: Joi.string().trim().max(100).optional(),
  categories: Joi.array()
    .items(Joi.string().trim().max(100))
    .max(20)
    .optional(),
  color: Joi.string().trim().max(50).optional(),
  colors: Joi.array().items(Joi.string().trim().max(50)).max(20).optional(),
  brand: Joi.string().trim().max(100).optional(),
  brands: Joi.array().items(Joi.string().trim().max(100)).max(20).optional(),
  status: Joi.string().trim().max(50).optional(),
  flightNumber: Joi.string().pattern(flightNumberPattern).optional(),
  flightDate: Joi.date().iso().optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
  q: Joi.string().min(2).max(100).trim().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  sort: Joi.string()
    .valid("-createdAt", "createdAt", "-date", "date", "relevance")
    .default("-createdAt"),
  cursor: Joi.string().trim().optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma pour les facettes (GET /api/search/facets)
 */
export const searchFacetsQuerySchema = Joi.object({
  type: Joi.string()
    .valid("lost", "found", "LOST", "FOUND", "all", "ALL")
    .optional(),
  airportId: Joi.string().trim().max(100).optional(),
  zoneId: Joi.string().trim().max(100).optional(),
  category: Joi.string().trim().max(100).optional(),
  color: Joi.string().trim().max(50).optional(),
  brand: Joi.string().trim().max(100).optional(),
  status: Joi.string().trim().max(50).optional(),
  flightNumber: Joi.string().pattern(flightNumberPattern).optional(),
  flightDate: Joi.date().iso().optional(),
  dateFrom: Joi.date().iso().optional(),
  dateTo: Joi.date().iso().optional(),
  q: Joi.string().min(2).max(100).trim().optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma pour les suggestions (GET /api/search/suggestions)
 */
export const searchSuggestionsQuerySchema = Joi.object({
  q: Joi.string().max(100).trim().allow("").optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma pour la recherche de proximité (GET /api/search/nearby)
 */
export const searchNearbyQuerySchema = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  radius: Joi.number().min(1).max(5000).default(500),
  airportId: Joi.string().trim().optional(),
  category: Joi.string().trim().optional(),
  type: Joi.string()
    .valid("lost", "found", "LOST", "FOUND", "all", "ALL")
    .optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma pour la recherche par matching (GET /api/search/matches)
 */
export const searchMatchesQuerySchema = Joi.object({
  declarationId: Joi.string().hex().length(24).required(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

/**
 * Schéma pour le langage naturel (POST /api/search/natural-language)
 */
export const naturalLanguageSearchBodySchema = Joi.object({
  text: Joi.string().min(2).max(500).required(),
  language: Joi.string().valid("fr", "en").default("fr").optional(),
  type: Joi.string().valid("lost", "found", "LOST", "FOUND").optional(),
  airportId: Joi.string().trim().max(100).optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export default {
  searchDeclarationsQuerySchema,
  advancedSearchBodySchema,
  searchFacetsQuerySchema,
  searchSuggestionsQuerySchema,
  searchNearbyQuerySchema,
  searchMatchesQuerySchema,
  naturalLanguageSearchBodySchema,
};
