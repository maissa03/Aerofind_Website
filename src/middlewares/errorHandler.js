import { AppError } from "../utils/AppError.js";

/**
 * Middleware centralisé de gestion des erreurs Express 5 (4 paramètres obligatoires).
 * Format de réponse uniforme strict : { success: false, error: { code, details } }.
 */
export const errorHandler = (err, req, res, next) => {
  let status = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let details = [];

  if (err instanceof AppError) {
    status = err.statusCode || 500;
    code = err.code || "INTERNAL_SERVER_ERROR";
    details = err.details || [];
  } else if (err.name === "CastError") {
    status = 400;
    code = "INVALID_ID";
    details = [{ field: err.path || "id", code: "INVALID_ID" }];
  } else if (err.name === "ValidationError") {
    // Erreur de validation Mongoose
    status = 400;
    code = "VALIDATION_ERROR";
    details = Object.keys(err.errors || {}).map((field) => ({
      field,
      code: "FIELD_INVALID",
    }));
  } else if (err.code === 11000) {
    // Erreur d'index unique MongoDB (doublon)
    status = 409;
    code = "DUPLICATE_RESOURCE";
    const field = Object.keys(err.keyPattern || {})[0] || "resource";
    details = [{ field, code: "DUPLICATE_RESOURCE" }];
  } else if (err.name === "TokenExpiredError") {
    status = 401;
    code = "AUTH_TOKEN_EXPIRED";
  } else if (err.name === "JsonWebTokenError") {
    status = 401;
    code = "AUTH_TOKEN_INVALID";
  } else if (
    err instanceof SyntaxError &&
    err.status === 400 &&
    "body" in err
  ) {
    // Corps JSON malformé reçu par express.json()
    status = 400;
    code = "VALIDATION_ERROR";
    details = [{ field: "body", code: "FIELD_INVALID_FORMAT" }];
  } else {
    // Erreur imprévue / interne
    console.error("[errorHandler] Erreur interne non gérée :", err);
    status = 500;
    code = "INTERNAL_SERVER_ERROR";
    details = [];
  }

  return res.status(status).json({
    success: false,
    error: {
      code,
      details,
    },
  });
};

export default errorHandler;
