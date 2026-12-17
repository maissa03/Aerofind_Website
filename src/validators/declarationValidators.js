import Joi from "joi";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const flightNumberRegex = /^[A-Z0-9]{2,3}[0-9]{1,4}[A-Z]?$/;

/**
 * Schéma pour une déclaration d'objet perdu (Declaration)
 */
export const createLostDeclarationSchema = Joi.object({
  type: Joi.string().valid("lost").required(),
  item: Joi.object({
    category: Joi.string().trim().required(),
    description: Joi.string().trim().min(5).max(1000).required(),
    brand: Joi.string().trim().allow("").default(""),
    colors: Joi.array().items(Joi.string().trim()).default([]),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).default([]),
  }).required(),
  location: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex).optional(),
    terminal: Joi.string().trim().allow("").default(""),
    zone: Joi.string().trim().allow("").default(""),
  }).optional(),
  flightNumber: Joi.string()
    .trim()
    .uppercase()
    .pattern(flightNumberRegex)
    .allow("")
    .optional(),
  lostAt: Joi.date().iso().max("now").required(),
});

/**
 * Schéma pour une déclaration d'objet trouvé (FoundObject)
 */
export const createFoundDeclarationSchema = Joi.object({
  type: Joi.string().valid("found").required(),
  item: Joi.object({
    category: Joi.string().trim().required(),
    description: Joi.string().trim().min(5).max(1000).required(),
    brand: Joi.string().trim().allow("").default(""),
    colors: Joi.array().items(Joi.string().trim()).default([]),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).default([]),
  }).required(),
  foundLocation: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex).optional(),
    terminal: Joi.string().trim().allow("").default(""),
    zone: Joi.string().trim().allow("").default(""),
  }).optional(),
  foundAt: Joi.date().iso().max("now").required(),
  storageLocation: Joi.object({
    type: Joi.string().valid("locker", "office", "other").default("other"),
    code: Joi.string().trim().allow("").default(""),
  }).optional(),
});

/**
 * Schéma combiné unique avec rejet strict des champs inconnus (anti-injection)
 */
export const createDeclarationSchema = Joi.object({
  type: Joi.string().valid("lost", "found").required(),
  item: Joi.object({
    category: Joi.string().trim().required(),
    description: Joi.string().trim().min(5).max(1000).required(),
    brand: Joi.string().trim().allow("").default(""),
    colors: Joi.array().items(Joi.string().trim()).default([]),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()).default([]),
  }).required(),
  location: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex).optional(),
    terminal: Joi.string().trim().allow("").default(""),
    zone: Joi.string().trim().allow("").default(""),
  }).optional(),
  foundLocation: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex).optional(),
    terminal: Joi.string().trim().allow("").default(""),
    zone: Joi.string().trim().allow("").default(""),
  }).optional(),
  flightNumber: Joi.string()
    .trim()
    .uppercase()
    .pattern(flightNumberRegex)
    .allow("")
    .optional(),
  lostAt: Joi.when("type", {
    is: "lost",
    then: Joi.date().iso().max("now").required(),
    otherwise: Joi.forbidden(),
  }),
  foundAt: Joi.when("type", {
    is: "found",
    then: Joi.date().iso().max("now").required(),
    otherwise: Joi.forbidden(),
  }),
  storageLocation: Joi.object({
    type: Joi.string().valid("locker", "office", "other").default("other"),
    code: Joi.string().trim().allow("").default(""),
  }).optional(),
});

/**
 * Schéma de mise à jour partielle d'une déclaration
 */
export const updateDeclarationSchema = Joi.object({
  item: Joi.object({
    description: Joi.string().trim().min(5).max(1000),
    brand: Joi.string().trim().allow(""),
    colors: Joi.array().items(Joi.string().trim()),
    distinctiveFeatures: Joi.array().items(Joi.string().trim()),
  }),
  location: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex),
    terminal: Joi.string().trim().allow(""),
    zone: Joi.string().trim().allow(""),
  }),
  foundLocation: Joi.object({
    airportId: Joi.string().pattern(objectIdRegex),
    terminal: Joi.string().trim().allow(""),
    zone: Joi.string().trim().allow(""),
  }),
  flightNumber: Joi.string()
    .trim()
    .uppercase()
    .pattern(flightNumberRegex)
    .allow(""),
  lostAt: Joi.date().iso().max("now"),
  foundAt: Joi.date().iso().max("now"),
  storageLocation: Joi.object({
    type: Joi.string().valid("locker", "office", "other"),
    code: Joi.string().trim().allow(""),
  }),
}).min(1);

/**
 * Schéma de transition contrôlée de statut
 */
export const updateStatusSchema = Joi.object({
  status: Joi.string()
    .valid(
      "open",
      "matching",
      "resolved",
      "closed",
      "reported",
      "stored",
      "claimed",
      "returned",
      "cancelled",
    )
    .required(),
  comment: Joi.string().trim().max(500),
});

/**
 * Schéma de filtrage pour les déclarations de l'utilisateur
 */
export const getMyDeclarationsQuerySchema = Joi.object({
  type: Joi.string().valid("lost", "found", "all").default("all"),
  status: Joi.string().trim(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});
