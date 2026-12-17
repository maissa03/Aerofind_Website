import { AppError } from "../utils/AppError.js";

/**
 * Middleware de capture des routes inexistantes (404).
 */
export const notFound = (req, res, next) => {
  next(
    new AppError("ROUTE_NOT_FOUND", [
      { path: req.originalUrl, method: req.method },
    ]),
  );
};

export default notFound;
