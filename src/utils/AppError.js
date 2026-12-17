import { readFileSync } from "fs";

// Lecture du dictionnaire d'erreurs centralisé
const errorCodesData = JSON.parse(
  readFileSync(
    new URL("../../shared/error-codes.json", import.meta.url),
    "utf-8",
  ),
);

// Aplatissement du dictionnaire pour une recherche O(1) par code d'erreur
const ERROR_REGISTRY = {};
for (const [, codes] of Object.entries(errorCodesData)) {
  for (const [code, meta] of Object.entries(codes)) {
    ERROR_REGISTRY[code] = meta;
  }
}

/**
 * Classe d'erreur opérationnelle centralisée pour AeroFind.
 * Le statut HTTP est déduit automatiquement du dictionnaire partagé (shared/error-codes.json).
 */
export class AppError extends Error {
  constructor(code, details = []) {
    super(code);
    this.name = "AppError";
    this.code = code;
    this.details = Array.isArray(details) ? details : [details];
    this.isOperational = true;

    const meta = ERROR_REGISTRY[code];
    if (meta && meta.status) {
      this.statusCode = meta.status;
    } else {
      console.warn(
        `[AppError] Code d'erreur non répertorié : "${code}", fallback 500`,
      );
      this.statusCode = 500;
    }

    Error.captureStackTrace(this, this.constructor);
  }
}

export { ERROR_REGISTRY };
export default AppError;
