import express from "express";
import {
  authenticateJWT,
  requireRole,
  publicRateLimit,
} from "../middlewares/auth.js";
import { validateQuery, validateParams } from "../middlewares/validate.js";
import {
  flightSearchQuerySchema,
  flightNumberParamSchema,
} from "../validators/flightValidators.js";
import {
  searchFlights,
  getFlightByNumber,
  getFlightCases,
  getFlightDeclarations,
} from "../controllers/flightController.js";

const router = express.Router();

/**
 * Routes Vols
 */

// GET /api/flights/search (Déclarée AVANT /:flightNumber)
router.get(
  "/search",
  publicRateLimit,
  validateQuery(flightSearchQuerySchema),
  searchFlights,
);

// GET /api/flights/:flightNumber/cases (Staff, Admin)
router.get(
  "/:flightNumber/cases",
  authenticateJWT,
  requireRole("staff", "admin"),
  validateParams(flightNumberParamSchema),
  getFlightCases,
);

// GET /api/flights/:flightNumber/declarations (Staff, Admin, vue agent)
router.get(
  "/:flightNumber/declarations",
  authenticateJWT,
  requireRole("staff", "admin"),
  validateParams(flightNumberParamSchema),
  getFlightDeclarations,
);

// GET /api/flights/:flightNumber (Public)
router.get(
  "/:flightNumber",
  publicRateLimit,
  validateParams(flightNumberParamSchema),
  getFlightByNumber,
);

export default router;
