import express from "express";
import {
  authenticateJWT,
  requireRole,
  publicRateLimit,
} from "../middlewares/auth.js";
import { validateQuery, validateBody } from "../middlewares/validate.js";
import {
  airportQuerySchema,
  createAirportSchema,
  updateAirportSchema,
  zoneQuerySchema,
  createZoneSchema,
  updateZoneSchema,
  airportActivityQuerySchema,
} from "../validators/airportValidators.js";
import {
  getAirports,
  getAirportById,
  createAirport,
  updateAirport,
  deleteAirport,
  getAirportMap,
  getAirportStorageLocations,
  getAirportActivity,
  getAirportZones,
  getZoneById,
  createZone,
  updateZone,
  deleteZone,
  getZoneDeclarations,
} from "../controllers/airportController.js";

const router = express.Router();

/**
 * Routes Aéroports
 */

// GET /api/airports (Public)
router.get(
  "/",
  publicRateLimit,
  validateQuery(airportQuerySchema),
  getAirports,
);

// POST /api/airports (Admin)
router.post(
  "/",
  authenticateJWT,
  requireRole("admin"),
  validateBody(createAirportSchema),
  createAirport,
);

// GET /api/airports/:airportId/map (Public) - Déclarée avant /:airportId pour éviter le conflit
router.get("/:airportId/map", publicRateLimit, getAirportMap);

// GET /api/airports/:airportId/storage-locations (Public)
router.get(
  "/:airportId/storage-locations",
  publicRateLimit,
  getAirportStorageLocations,
);

// GET /api/airports/:airportId/activity (Staff, Admin)
router.get(
  "/:airportId/activity",
  authenticateJWT,
  requireRole("staff", "admin"),
  validateQuery(airportActivityQuerySchema),
  getAirportActivity,
);

/**
 * Sous-routes Zones
 */

// GET /api/airports/:airportId/zones
router.get(
  "/:airportId/zones",
  publicRateLimit,
  validateQuery(zoneQuerySchema),
  getAirportZones,
);

// POST /api/airports/:airportId/zones (Admin)
router.post(
  "/:airportId/zones",
  authenticateJWT,
  requireRole("admin"),
  validateBody(createZoneSchema),
  createZone,
);

// GET /api/airports/:airportId/zones/:zoneId/declarations (Connecté)
router.get(
  "/:airportId/zones/:zoneId/declarations",
  authenticateJWT,
  getZoneDeclarations,
);

// GET /api/airports/:airportId/zones/:zoneId (Public)
router.get("/:airportId/zones/:zoneId", publicRateLimit, getZoneById);

// PATCH /api/airports/:airportId/zones/:zoneId (Admin)
router.patch(
  "/:airportId/zones/:zoneId",
  authenticateJWT,
  requireRole("admin"),
  validateBody(updateZoneSchema),
  updateZone,
);

// DELETE /api/airports/:airportId/zones/:zoneId (Admin)
router.delete(
  "/:airportId/zones/:zoneId",
  authenticateJWT,
  requireRole("admin"),
  deleteZone,
);

/**
 * Opérations sur l'aéroport lui-même (:airportId)
 */

// GET /api/airports/:airportId (Public)
router.get("/:airportId", publicRateLimit, getAirportById);

// PATCH /api/airports/:airportId (Admin)
router.patch(
  "/:airportId",
  authenticateJWT,
  requireRole("admin"),
  validateBody(updateAirportSchema),
  updateAirport,
);

// DELETE /api/airports/:airportId (Admin)
router.delete(
  "/:airportId",
  authenticateJWT,
  requireRole("admin"),
  deleteAirport,
);

export default router;
