import express from "express";
import {
  authenticateJWT,
  requireRole,
  exportRateLimit,
  mediaRateLimit,
  uploadLimit,
  validateFileType,
  validateImageType,
} from "../middlewares/auth.js";
import { uploadMedia } from "../middlewares/upload.js";
import {
  validateQuery,
  validateBody,
  validateObjectId,
} from "../middlewares/validate.js";
import {
  searchDeclarationsQuerySchema,
  advancedSearchBodySchema,
  searchFacetsQuerySchema,
  searchSuggestionsQuerySchema,
  searchNearbyQuerySchema,
  searchMatchesQuerySchema,
  naturalLanguageSearchBodySchema,
} from "../validators/searchValidators.js";
import {
  getDeclarations,
  advancedSearch,
  getFilters,
  getFacets,
  getSuggestions,
  getMatches,
  getSimilar,
  getNearby,
  exportDeclarations,
  naturalLanguageSearch,
  voiceSearch,
  imageSearch,
} from "../controllers/searchController.js";

const router = express.Router();

/**
 * 1. Export CSV (déclaré avant les routes paramétrées)
 * GET /api/search/declarations/export (Staff, Admin, 5 req / 10 min)
 */
router.get(
  "/declarations/export",
  authenticateJWT,
  requireRole("staff", "admin"),
  exportRateLimit,
  validateQuery(searchDeclarationsQuerySchema),
  exportDeclarations
);

/**
 * 2. Recherche de déclarations
 * GET /api/search/declarations (Staff, Admin)
 */
router.get(
  "/declarations",
  authenticateJWT,
  requireRole("staff", "admin"),
  validateQuery(searchDeclarationsQuerySchema),
  getDeclarations
);

/**
 * 3. Recherche avancée
 * POST /api/search/advanced (Tous utilisateurs connectés)
 */
router.post(
  "/advanced",
  authenticateJWT,
  validateBody(advancedSearchBodySchema),
  advancedSearch
);

/**
 * 4. Filtres de recherche
 * GET /api/search/filters (Tous utilisateurs connectés)
 */
router.get(
  "/filters",
  authenticateJWT,
  getFilters
);

/**
 * 5. Facettes agrégées
 * GET /api/search/facets (Tous utilisateurs connectés)
 */
router.get(
  "/facets",
  authenticateJWT,
  validateQuery(searchFacetsQuerySchema),
  getFacets
);

/**
 * 6. Suggestions et recherches récentes
 * GET /api/search/suggestions (Tous utilisateurs connectés)
 */
router.get(
  "/suggestions",
  authenticateJWT,
  validateQuery(searchSuggestionsQuerySchema),
  getSuggestions
);

/**
 * 7. Matches calculés à la volée
 * GET /api/search/matches (Voyageur, Staff, Admin)
 */
router.get(
  "/matches",
  authenticateJWT,
  validateQuery(searchMatchesQuerySchema),
  getMatches
);

/**
 * 8. Objets similaires
 * GET /api/search/similar/:declarationId (Propriétaire ou Staff/Admin)
 */
router.get(
  "/similar/:declarationId",
  authenticateJWT,
  validateObjectId("declarationId"),
  getSimilar
);

/**
 * 9. Recherche de proximité géographique
 * GET /api/search/nearby (Tous utilisateurs connectés)
 */
router.get(
  "/nearby",
  authenticateJWT,
  validateQuery(searchNearbyQuerySchema),
  getNearby
);

/**
 * 10. Recherche en langage naturel
 * POST /api/search/natural-language (Tous utilisateurs connectés)
 */
router.post(
  "/natural-language",
  authenticateJWT,
  validateBody(naturalLanguageSearchBodySchema),
  naturalLanguageSearch
);

/**
 * 11. Recherche vocale
 * POST /api/search/voice (Tous utilisateurs connectés, 10 req / min, 5 Mo max)
 */
router.post(
  "/voice",
  authenticateJWT,
  mediaRateLimit,
  uploadLimit(5 * 1024 * 1024),
  uploadMedia.single("audio"),
  validateFileType,
  voiceSearch
);

/**
 * 12. Recherche par image
 * POST /api/search/image (Tous utilisateurs connectés, 10 req / min, 5 Mo max)
 */
router.post(
  "/image",
  authenticateJWT,
  mediaRateLimit,
  uploadLimit(5 * 1024 * 1024),
  uploadMedia.single("image"),
  validateImageType,
  imageSearch
);

export default router;
