import Joi from "joi";
import { objectIdPattern } from "./common.js";

export const airportQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  country: Joi.string().trim().max(100).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const createAirportSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  code: Joi.string().trim().uppercase().length(3).required(),
  city: Joi.string().trim().max(100).optional().default(""),
  country: Joi.string().trim().max(100).optional().default(""),
  timezone: Joi.string().trim().max(50).optional().default("UTC"),
  terminals: Joi.array().items(Joi.string().trim()).optional(),
  zones: Joi.array().items(Joi.string().trim()).optional(),
  isActive: Joi.boolean().optional().default(true),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const updateAirportSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).optional(),
  city: Joi.string().trim().max(100).optional(),
  country: Joi.string().trim().max(100).optional(),
  timezone: Joi.string().trim().max(50).optional(),
  terminals: Joi.array().items(Joi.string().trim()).optional(),
  zones: Joi.array().items(Joi.string().trim()).optional(),
  isActive: Joi.boolean().optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const zoneQuerySchema = Joi.object({
  type: Joi.string()
    .valid(
      "TERMINAL",
      "GATE",
      "BAGGAGE_CLAIM",
      "SECURITY",
      "CHECKIN",
      "SHOP",
      "OTHER",
    )
    .optional(),
  parentZoneId: Joi.string().pattern(objectIdPattern).optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const createZoneSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  code: Joi.string().trim().uppercase().min(2).max(50).required(),
  type: Joi.string()
    .valid(
      "TERMINAL",
      "GATE",
      "BAGGAGE_CLAIM",
      "SECURITY",
      "CHECKIN",
      "SHOP",
      "OTHER",
    )
    .required(),
  parentZoneId: Joi.string().pattern(objectIdPattern).allow(null).optional(),
  location: Joi.object({
    type: Joi.string().valid("Point", "Polygon").default("Point"),
    coordinates: Joi.array().items(Joi.any()).required(),
  }).optional(),
  isActive: Joi.boolean().optional().default(true),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const updateZoneSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  code: Joi.string().trim().uppercase().min(2).max(50).optional(),
  type: Joi.string()
    .valid(
      "TERMINAL",
      "GATE",
      "BAGGAGE_CLAIM",
      "SECURITY",
      "CHECKIN",
      "SHOP",
      "OTHER",
    )
    .optional(),
  parentZoneId: Joi.string().pattern(objectIdPattern).allow(null).optional(),
  location: Joi.object({
    type: Joi.string().valid("Point", "Polygon"),
    coordinates: Joi.array().items(Joi.any()).required(),
  }).optional(),
  isActive: Joi.boolean().optional(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const airportActivityQuerySchema = Joi.object({
  from: Joi.date().iso().optional(),
  to: Joi.date().iso().optional(),
  groupBy: Joi.string().valid("zone", "type").default("zone"),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const locationSearchQuerySchema = Joi.object({
  q: Joi.string().trim().min(2).max(60).required(),
  airportId: Joi.string().trim().optional(),
  limit: Joi.number().integer().min(1).max(10).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export default {
  airportQuerySchema,
  createAirportSchema,
  updateAirportSchema,
  zoneQuerySchema,
  createZoneSchema,
  updateZoneSchema,
  airportActivityQuerySchema,
  locationSearchQuerySchema,
};
