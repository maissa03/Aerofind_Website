import {
  searchDeclarations,
  getAvailableFilters,
  getSearchFacets,
} from "../services/search/searchService.js";
import {
  getSuggestions as fetchSuggestions,
  logSearchQuery,
} from "../services/search/suggestionsService.js";
import {
  findMatchesOnTheFly,
  findSimilarDeclarations,
} from "../services/search/matchingService.js";
import { searchNearby as fetchNearby } from "../services/search/nearbyService.js";
import { streamDeclarationsCsv } from "../services/search/exportService.js";
import { searchByNaturalLanguage } from "../services/search/naturalLanguageParser.js";
import { processVoiceSearch } from "../services/search/voiceService.js";
import { searchByImage } from "../services/search/imageFingerprintService.js";

/**
 * GET /api/search/declarations
 * Réservé au staff / admin
 */
export const getDeclarations = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche standard de déclarations (Staff / Admin)'
     #swagger.description = 'Liste paginée avec filtres multiples (catégorie, aéroport, statut, dates).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['q'] = { in: 'query', type: 'string', description: 'Texte libre' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['lost', 'found', 'all'], description: 'Type d\'objet' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', description: 'Statut' }
     #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Catégorie' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', description: 'Code aéroport' }
     #swagger.responses[200] = { description: 'Résultats de recherche retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff ou admin requis' }
  */
  const criteria = req.validated?.query || req.query || {};
  const result = await searchDeclarations({
    criteria,
    user: req.user,
  });

  return res.status(200).json(result);
};

/**
 * POST /api/search/advanced
 * Recherche avancée accessible à tous les utilisateurs authentifiés
 */
export const advancedSearch = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche multicritère avancée'
     #swagger.description = 'Recherche détaillée avec filtres d\'aéroports, catégories, couleurs, marques et plages de dates.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               query: { type: 'string', example: 'Valise' },
               type: { type: 'string', enum: ['lost', 'found', 'all'], example: 'found' },
               categories: { type: 'array', items: { type: 'string' }, example: ['Bagages & Sacs'] },
               colors: { type: 'array', items: { type: 'string' }, example: ['Noir'] },
               brand: { type: 'string', example: 'Samsonite' },
               airportId: { type: 'string', example: 'TUN' },
               dateFrom: { type: 'string', format: 'date-time', example: '2026-11-01T00:00:00.000Z' },
               dateTo: { type: 'string', format: 'date-time', example: '2026-11-28T23:59:59.000Z' },
               page: { type: 'integer', default: 1, example: 1 },
               limit: { type: 'integer', default: 10, example: 10 }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Résultats de recherche avancée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Critères invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const criteria = req.validated?.body || req.body || {};
  const result = await searchDeclarations({
    criteria,
    user: req.user,
  });

  return res.status(200).json(result);
};

/**
 * GET /api/search/filters
 * Retourne les filtres disponibles (Cache-Control: private, max-age=300)
 */
export const getFilters = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Obtenir les valeurs de filtres disponibles'
     #swagger.description = 'Renvoie les listes des catégories, statuts et aéroports indexés pour alimenter les menus.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Filtres disponibles retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  res.setHeader("Cache-Control", "private, max-age=300");
  const filters = await getAvailableFilters();
  return res.status(200).json({
    success: true,
    data: filters,
  });
};

/**
 * GET /api/search/facets
 * Retourne les facettes agrégées
 */
export const getFacets = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Facettes agrégées de recherche'
     #swagger.description = 'Agrégation des volumes d\'objets par statut, catégorie et aéroport selon la recherche.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['q'] = { in: 'query', type: 'string', description: 'Mots-clés de recherche' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['lost', 'found', 'all'], description: 'Type d\'objet' }
     #swagger.responses[200] = { description: 'Facettes agrégées retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const criteria = req.validated?.query || req.query || {};
  const facets = await getSearchFacets({
    criteria,
    user: req.user,
  });

  return res.status(200).json({
    success: true,
    data: facets,
  });
};

/**
 * GET /api/search/suggestions
 * Retourne les suggestions et requêtes récentes
 */
export const getSuggestions = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Suggestions et auto-complétion'
     #swagger.description = 'Fournit des suggestions de saisie et les termes populaires en temps réel.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['q'] = { in: 'query', required: true, type: 'string', example: 'Val', description: 'Début du texte recherché' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 5, description: 'Nombre de suggestions' }
     #swagger.responses[200] = { description: 'Suggestions retournées' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Terme de recherche requis' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const q = req.validated?.query?.q ?? req.query?.q ?? "";
  const suggestions = await fetchSuggestions({
    query: q,
    userId: req.user?.id,
  });

  // Enregistrement asynchrone dans SearchLog après réponse (finish event)
  if (q && q.trim().length >= 2 && req.user?.id) {
    res.on("finish", () => {
      logSearchQuery(req.user.id, q);
    });
  }

  return res.status(200).json({
    success: true,
    data: suggestions,
  });
};

/**
 * GET /api/search/matches
 * Correspondances calculées à la volée (Role: Traveler / Staff / Admin)
 */
export const getMatches = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Matches calculés à la volée'
     #swagger.description = 'Calcul instantané des correspondances potentielles pour un objet donné.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['declarationId'] = { in: 'query', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.parameters['minScore'] = { in: 'query', type: 'number', minimum: 0, maximum: 1, default: 0.5, description: 'Score minimal' }
     #swagger.responses[200] = { description: 'Matches calculés retournés' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : declarationId requis' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const declarationId =
    req.validated?.query?.declarationId || req.query?.declarationId;
  const page = parseInt(req.validated?.query?.page || req.query?.page, 10) || 1;
  const limit =
    parseInt(req.validated?.query?.limit || req.query?.limit, 10) || 10;

  const matches = await findMatchesOnTheFly({
    declarationId,
    user: req.user,
    page,
    limit,
  });

  return res.status(200).json(matches);
};

/**
 * GET /api/search/similar/:declarationId
 * Objets similaires calculés à la volée
 */
export const getSimilar = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Objets similaires'
     #swagger.description = 'Recherche les objets partageant des caractéristiques proches d\'une déclaration donnée.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['declarationId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Objets similaires trouvés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const declarationId = req.params.declarationId || req.params.id;
  const page = parseInt(req.query?.page, 10) || 1;
  const limit = parseInt(req.query?.limit, 10) || 10;

  const similar = await findSimilarDeclarations({
    declarationId,
    user: req.user,
    page,
    limit,
  });

  return res.status(200).json(similar);
};

/**
 * GET /api/search/nearby
 * Recherche de proximité géospatiale
 */
export const getNearby = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche de proximité géographique'
     #swagger.description = 'Recherche géospatiale des objets perdus ou trouvés autour d\'un point GPS.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['latitude'] = { in: 'query', required: true, type: 'number', example: 36.8510, description: 'Latitude' }
     #swagger.parameters['longitude'] = { in: 'query', required: true, type: 'number', example: 10.2272, description: 'Longitude' }
     #swagger.parameters['maxDistance'] = { in: 'query', type: 'number', default: 500, example: 200, description: 'Rayon maximal en mètres' }
     #swagger.responses[200] = { description: 'Objets à proximité retournés' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Coordonnées invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const { lat, lng, radius, airportId, type, category, page, limit } =
    req.validated?.query || req.query || {};

  const nearby = await fetchNearby({
    airportId,
    lat,
    lng,
    radius,
    type,
    category,
    user: req.user,
    page,
    limit,
  });

  return res.status(200).json(nearby);
};

/**
 * GET /api/search/declarations/export
 * Exportation CSV en streaming (Staff, Admin - 5 par 10 min)
 */
export const exportDeclarations = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Exporter des déclarations en CSV (Staff / Admin)'
     #swagger.description = 'Exporte les déclarations sous forme de fichier CSV selon les filtres fournis.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 50, description: 'Nombre d\'éléments' }
     #swagger.parameters['q'] = { in: 'query', type: 'string', description: 'Mots-clés' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['lost', 'found', 'all'], description: 'Type de déclaration' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', description: 'Statut' }
     #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Catégorie' }
     #swagger.responses[200] = { description: 'Fichier CSV généré' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff ou admin requis' }
     #swagger.responses[429] = { description: 'Limite de débit dépassée (5 req / 10 min)' }
  */
  const criteria = req.validated?.query || req.query || {};
  await streamDeclarationsCsv({
    criteria,
    res,
  });
};

/**
 * POST /api/search/natural-language
 * Analyse en langage naturel avec ré-ordonnancement pondéré
 */
export const naturalLanguageSearch = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche en langage naturel'
     #swagger.description = 'Extraction d\'entités (catégorie, couleur, lieu, vol) depuis une phrase en français.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['text'],
             properties: {
               text: { type: 'string', example: 'J\'ai égaré ma valise Samsonite noire au Terminal 1 de Tunis après le vol TU720' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Recherche sémantique exécutée avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Texte requis' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const { text, language, type, airportId } =
    req.validated?.body || req.body || {};
  const result = await searchByNaturalLanguage({
    text,
    language,
    type,
    airportId,
    user: req.user,
  });

  return res.status(200).json(result);
};

/**
 * POST /api/search/voice
 * Recherche vocale par commande audio ou transcript
 */
export const voiceSearch = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche vocale'
     #swagger.description = 'Upload d\'un fichier audio (max 5 Mo) transcrit puis traité par le moteur de recherche.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'multipart/form-data': {
           schema: {
             type: 'object',
             required: ['audio'],
             properties: {
               audio: { type: 'string', format: 'binary', description: 'Fichier audio (WAV, MP3, M4A, OGG, WebM)' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Recherche vocale traitée' }
     #swagger.responses[400] = { description: 'FILE_TYPE_NOT_ALLOWED / FILE_TOO_LARGE : Fichier audio invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[422] = { description: 'TRANSCRIPTION_NOT_CONFIGURED : Service de transcription indisponible' }
     #swagger.responses[429] = { description: 'RATE_LIMIT_EXCEEDED : Limite de 10 requêtes/minute dépassée' }
  */
  const result = await processVoiceSearch({
    file: req.file,
    body: req.body || {},
    user: req.user,
  });

  return res.status(200).json(result);
};

/**
 * POST /api/search/image
 * Recherche par similarité visuelle (dHash 64 bits + histogramme 4x4x4)
 */
export const imageSearch = async (req, res, next) => {
  /* #swagger.tags = ['Search']
     #swagger.summary = 'Recherche par image'
     #swagger.description = 'Upload d\'une image (JPEG, PNG, WebP max 5 Mo) pour extraction d\'empreinte visuelle et matching.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'multipart/form-data': {
           schema: {
             type: 'object',
             required: ['image'],
             properties: {
               image: { type: 'string', format: 'binary', description: 'Photo de l\'objet' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Recherche visuelle exécutée' }
     #swagger.responses[400] = { description: 'FILE_TYPE_NOT_ALLOWED / FILE_TOO_LARGE : Image invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[429] = { description: 'RATE_LIMIT_EXCEEDED : Limite de 10 requêtes/minute dépassée' }
  */
  const result = await searchByImage({
    file: req.file,
    airportId: req.body?.airportId,
    type: req.body?.type,
    user: req.user,
  });

  return res.status(200).json(result);
};

export default {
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
};
