import express from "express";
import { publicRateLimit } from "../middlewares/auth.js";
import { validateQuery, validateObjectId } from "../middlewares/validate.js";
import {
  publicOverviewQuerySchema,
  publicItemsQuerySchema,
} from "../validators/publicValidators.js";
import {
  getOverview,
  getItems,
  getItemById,
} from "../controllers/publicController.js";

const router = express.Router();

// GET /api/public/overview - Aperçu vitrine de la plateforme
router.get(
  "/overview",
  publicRateLimit,
  validateQuery(publicOverviewQuerySchema),
  getOverview,
);

// GET /api/public/items - Catalogue public paginé
router.get(
  "/items",
  publicRateLimit,
  validateQuery(publicItemsQuerySchema),
  getItems,
);

// GET /api/public/items/:id - Détail public d'une annonce
router.get("/items/:id", publicRateLimit, validateObjectId("id"), getItemById);

export default router;
