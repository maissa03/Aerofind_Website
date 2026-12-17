import express from "express";
import { publicRateLimit } from "../middlewares/auth.js";
import { validateQuery } from "../middlewares/validate.js";
import { locationSearchQuerySchema } from "../validators/airportValidators.js";
import { searchLocations } from "../controllers/airportController.js";

const router = express.Router();

// GET /api/locations/search (Public, rateLimit)
router.get(
  "/search",
  publicRateLimit,
  validateQuery(locationSearchQuerySchema),
  searchLocations,
);

export default router;
