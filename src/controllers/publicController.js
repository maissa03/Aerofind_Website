import mongoose from "mongoose";
import Airport from "../models/Airport.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import { AppError } from "../utils/AppError.js";
import { resolveAirport } from "../services/search/searchService.js";
import { formatPublicView } from "../services/search/visibility.js";

/**
 * GET /api/public/overview
 * Aperçu vitrine de la plateforme pour la page d'accueil visiteur.
 * Zéro donnée personnelle ni compteur interne sensible.
 */
export const getOverview = async (req, res) => {
  /* #swagger.tags = ['Public - Visiteur']
     #swagger.summary = 'Aperçu vitrine de la plateforme'
     #swagger.description = 'Statistiques publiques en temps réel et derniers objets restitués/publiés.'
     #swagger.responses[200] = { description: 'Aperçu public récupéré avec succès' }
  */
  res.setHeader("Cache-Control", "public, max-age=60");

  const [activeAirports, returnedFound, resolvedLost, recentLost, recentFound] =
    await Promise.all([
      Airport.countDocuments({ isActive: true }),
      FoundObject.countDocuments({ status: "returned", deletedAt: null }),
      Declaration.countDocuments({ status: "resolved", deletedAt: null }),
      Declaration.find({
        status: { $in: ["open", "matching"] },
        isHidden: { $ne: true },
        deletedAt: null,
        "moderation.status": { $ne: "flagged" },
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      FoundObject.find({
        status: { $in: ["reported", "stored"] },
        isHidden: { $ne: true },
        deletedAt: null,
        "moderation.status": { $ne: "flagged" },
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

  const returnedItems = returnedFound + resolvedLost;

  // Fusion et tri chronologique descendant pour retenir les 6 dernières annonces
  const combinedRecent = [
    ...recentLost.map((item) => ({ ...item, type: "lost" })),
    ...recentFound.map((item) => ({ ...item, type: "found" })),
  ];

  combinedRecent.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const recentItems = combinedRecent
    .slice(0, 6)
    .map((item) => formatPublicView(item));

  return res.status(200).json({
    success: true,
    data: {
      activeAirports,
      returnedItems,
      recentItems,
    },
  });
};

/**
 * GET /api/public/items
 * Catalogue public paginé d'annonces actives avec filtres stricts.
 */
export const getItems = async (req, res) => {
  /* #swagger.tags = ['Public - Visiteur']
     #swagger.summary = 'Catalogue public des annonces'
     #swagger.description = 'Recherche et consultation publique paginée des objets perdus et trouvés.'
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Éléments par page (max 50)' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['lost', 'found', 'all'], default: 'all', description: 'Type d\'objet' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', description: 'Code ou ID aéroport (ex. TUN)' }
     #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Catégorie d\'objet (ex. Électronique)' }
     #swagger.parameters['color'] = { in: 'query', type: 'string', description: 'Couleur principale (ex. Noir)' }
     #swagger.parameters['q'] = { in: 'query', type: 'string', description: 'Mots-clés de recherche' }
     #swagger.responses[200] = { description: 'Catalogue public retourné' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Paramètres query invalides' }
  */
  res.setHeader("Cache-Control", "public, max-age=60");

  const {
    page = 1,
    limit = 10,
    type = "all",
    airportId,
    category,
    color,
    q,
  } = req.validated?.query || req.query || {};

  const normalizedType = String(type || "all").toLowerCase();

  // Critères de visibilité stricts : annonces actives, non masquées, non supprimées
  const baseDeclFilter = {
    status: { $in: ["open", "matching"] },
    isHidden: { $ne: true },
    deletedAt: null,
    "moderation.status": { $ne: "flagged" },
  };

  const baseFoundFilter = {
    status: { $in: ["reported", "stored"] },
    isHidden: { $ne: true },
    deletedAt: null,
    "moderation.status": { $ne: "flagged" },
  };

  // Filtrage aéroport (code IATA ou ObjectId)
  if (airportId) {
    const airportDoc = await resolveAirport(airportId);
    if (airportDoc) {
      baseDeclFilter["location.airportId"] = airportDoc._id;
      baseFoundFilter["foundLocation.airportId"] = airportDoc._id;
    } else if (/^[0-9a-fA-F]{24}$/.test(airportId.trim())) {
      baseDeclFilter["location.airportId"] = airportId.trim();
      baseFoundFilter["foundLocation.airportId"] = airportId.trim();
    } else {
      // Aéroport introuvable : aucun résultat
      baseDeclFilter["location.airportId"] = new mongoose.Types.ObjectId();
      baseFoundFilter["foundLocation.airportId"] = new mongoose.Types.ObjectId();
    }
  }

  // Filtrage par catégorie
  if (category) {
    const catRegex = new RegExp(`^${category.trim()}$`, "i");
    baseDeclFilter["item.category"] = catRegex;
    baseFoundFilter["item.category"] = catRegex;
  }

  // Filtrage par couleur
  if (color) {
    const colRegex = new RegExp(`^${color.trim()}$`, "i");
    baseDeclFilter["item.colors"] = colRegex;
    baseFoundFilter["item.colors"] = colRegex;
  }

  // Recherche textuelle q
  if (q) {
    const escapedQ = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regexQ = new RegExp(escapedQ, "i");
    const textQuery = {
      $or: [
        { "item.title": regexQ },
        { "item.category": regexQ },
        { "item.description": regexQ },
        { "item.brand": regexQ },
      ],
    };
    baseDeclFilter.$and = baseDeclFilter.$and
      ? [...baseDeclFilter.$and, textQuery]
      : [textQuery];
    baseFoundFilter.$and = baseFoundFilter.$and
      ? [...baseFoundFilter.$and, textQuery]
      : [textQuery];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  let total = 0;
  let results = [];

  if (normalizedType === "lost") {
    [total, results] = await Promise.all([
      Declaration.countDocuments(baseDeclFilter),
      Declaration.find(baseDeclFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);
    results = results.map((item) => ({ ...item, type: "lost" }));
  } else if (normalizedType === "found") {
    [total, results] = await Promise.all([
      FoundObject.countDocuments(baseFoundFilter),
      FoundObject.find(baseFoundFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);
    results = results.map((item) => ({ ...item, type: "found" }));
  } else {
    // type === "all"
    const [declCount, foundCount] = await Promise.all([
      Declaration.countDocuments(baseDeclFilter),
      FoundObject.countDocuments(baseFoundFilter),
    ]);
    total = declCount + foundCount;

    const [declList, foundList] = await Promise.all([
      Declaration.find(baseDeclFilter)
        .sort({ createdAt: -1 })
        .limit(skip + limitNum)
        .lean(),
      FoundObject.find(baseFoundFilter)
        .sort({ createdAt: -1 })
        .limit(skip + limitNum)
        .lean(),
    ]);

    const combined = [
      ...declList.map((item) => ({ ...item, type: "lost" })),
      ...foundList.map((item) => ({ ...item, type: "found" })),
    ];

    combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    results = combined.slice(skip, skip + limitNum);
  }

  const data = results.map((item) => formatPublicView(item));
  const totalPages = Math.ceil(total / limitNum) || 1;

  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages,
      hasNext: pageNum < totalPages,
    },
  });
};

/**
 * GET /api/public/items/:id
 * Détail public d'une annonce perdue ou trouvée.
 * Rejette avec 404 DECLARATION_NOT_FOUND si supprimée, masquée, clôturée ou inexistante.
 */
export const getItemById = async (req, res) => {
  /* #swagger.tags = ['Public - Visiteur']
     #swagger.summary = 'Détail public d\'une annonce'
     #swagger.description = 'Consulte les détails non sensibles d\'un objet trouvé ou perdu publié.'
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'Identifiant ObjectId de l\'objet' }
     #swagger.responses[200] = { description: 'Détail de l\'annonce récupéré' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[404] = { description: 'OBJECT_NOT_FOUND : Annonce introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=60");

  const { id } = req.params;

  let item = await Declaration.findOne({
    _id: id,
    status: { $in: ["open", "matching"] },
    isHidden: { $ne: true },
    deletedAt: null,
    "moderation.status": { $ne: "flagged" },
  }).lean();

  let type = "lost";

  if (!item) {
    item = await FoundObject.findOne({
      _id: id,
      status: { $in: ["reported", "stored"] },
      isHidden: { $ne: true },
      deletedAt: null,
      "moderation.status": { $ne: "flagged" },
    }).lean();
    type = "found";
  }

  if (!item) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  const data = formatPublicView({ ...item, type });

  return res.status(200).json({
    success: true,
    data,
  });
};

export default {
  getOverview,
  getItems,
  getItemById,
};
