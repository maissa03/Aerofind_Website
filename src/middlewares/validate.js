import mongoose from "mongoose";
import { AppError } from "../utils/AppError.js";

/**
 * Vérification récursive pour interdire les injections NoSQL (clés débutant par $ ou contenant un point .)
 */
const checkNoSqlInjection = (obj) => {
  if (!obj || typeof obj !== "object") return null;

  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) {
      return key;
    }
    const val = obj[key];
    if (val && typeof val === "object") {
      const forbiddenKey = checkNoSqlInjection(val);
      if (forbiddenKey) return forbiddenKey;
    }
  }
  return null;
};

/**
 * Traduction des types d'erreurs Joi en codes AeroFind normalisés.
 * Aucun message textuel n'est retourné au client.
 */
const mapJoiErrorType = (detail) => {
  const { type, context } = detail;

  switch (type) {
    case "any.required":
      return "FIELD_REQUIRED";
    case "string.min":
    case "array.min":
      return "FIELD_TOO_SHORT";
    case "string.max":
    case "array.max":
      return "FIELD_TOO_LONG";
    case "string.email":
      return "FIELD_INVALID_EMAIL";
    case "string.pattern.name":
      switch (context?.name) {
        case "invalidName":
          return "FIELD_INVALID_NAME";
        case "invalidPhone":
          return "FIELD_INVALID_PHONE";
        case "noLowercase":
          return "PASSWORD_NO_LOWERCASE";
        case "noUppercase":
          return "PASSWORD_NO_UPPERCASE";
        case "noDigit":
          return "PASSWORD_NO_DIGIT";
        case "noSpecial":
          return "PASSWORD_NO_SPECIAL";
        default:
          return "FIELD_INVALID_FORMAT";
      }
    case "string.pattern.base":
      return "FIELD_INVALID_FORMAT";
    case "number.min":
    case "number.max":
    case "number.base":
      return "FIELD_OUT_OF_RANGE";
    case "object.unknown":
      return "FIELD_NOT_ALLOWED";
    case "phone.invalid":
      return "FIELD_INVALID_PHONE";
    default:
      return "FIELD_INVALID";
  }
};

/**
 * Middleware générique de validation Joi.
 * Compatible Express 5.3 : n'écrase pas req.query (lecture seule), stocke dans req.validated[source].
 */
const createValidator = (schema, source) => {
  return (req, res, next) => {
    // Initialisation du conteneur req.validated
    if (!req.validated) {
      req.validated = {};
    }

    const dataToValidate = req[source] || {};

    // Détection d'injection NoSQL ($ ou .)
    const forbiddenKey = checkNoSqlInjection(dataToValidate);
    if (forbiddenKey) {
      return next(
        new AppError("VALIDATION_ERROR", [
          { field: forbiddenKey, code: "FIELD_NOT_ALLOWED" },
        ]),
      );
    }

    // Validation Joi : abortEarly: false pour capturer tous les champs invalides, convert: true
    const { error, value } = schema.validate(dataToValidate, {
      abortEarly: false,
      convert: true,
      allowUnknown: false, // Rejet strict des champs inconnus (FIELD_NOT_ALLOWED)
    });

    if (error) {
      const details = error.details.map((detail) => {
        const field = detail.path.join(".");
        const code = mapJoiErrorType(detail);

        return { field, code };
      });

      return next(new AppError("VALIDATION_ERROR", details));
    }

    // Stockage dans req.validated (pour Express 5 où req.query est en lecture seule)
    req.validated[source] = value;
    if (source === "body") {
      req.body = value;
    }

    return next();
  };
};

export const validateBody = (schema) => createValidator(schema, "body");
export const validateQuery = (schema) => createValidator(schema, "query");
export const validateParams = (schema) => createValidator(schema, "params");

/**
 * Alias de compatibilité avec les libellés de l'Excel (ex. validate(querySchema, 'query'))
 */
export const validate = (schema, source = "body") =>
  createValidator(schema, source);

/**
 * Validation d'un ObjectId MongoDB dans req.params
 */
export const validateObjectId = (paramName = "id") => {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return next(
        new AppError("INVALID_ID", [{ field: paramName, code: "INVALID_ID" }]),
      );
    }
    return next();
  };
};

export default {
  validateBody,
  validateQuery,
  validateParams,
  validate,
  validateObjectId,
};
