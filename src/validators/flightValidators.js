import Joi from "joi";
import { flightNumberPattern } from "./common.js";

export const flightSearchQuerySchema = Joi.object({
  q: Joi.string().trim().min(2).max(20).required(),
  airportId: Joi.string().trim().optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export const flightNumberParamSchema = Joi.object({
  flightNumber: Joi.string().pattern(flightNumberPattern).required(),
}).options({ abortEarly: false, convert: true, allowUnknown: false });

export default {
  flightSearchQuerySchema,
  flightNumberParamSchema,
};
