import mongoose from "mongoose";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import Airport from "../../models/Airport.js";
import Zone from "../../models/Zone.js";
import {
  formatPublicView,
  formatAgentView,
  getVisibilityQueryFilter,
} from "./visibility.js";

/**
 * Encode / decode un curseur opaque basé sur createdAt et _id
 */
export const encodeCursor = (doc) => {
  if (!doc) return null;
  const payload = JSON.stringify({
    createdAt: doc.createdAt,
    id: doc._id?.toString() || doc.id,
  });
  return Buffer.from(payload).toString("base64");
};

export const decodeCursor = (cursorString) => {
  if (!cursorString) return null;
  try {
    const raw = Buffer.from(cursorString, "base64").toString("utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/**
 * Résout un aéroport par code (ex: TUN) ou ObjectId
 */
export const resolveAirport = async (airportParam) => {
  if (!airportParam) return null;
  const trimmed = airportParam.trim();

  // Si c'est un ObjectId valide
  if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
    const airport = await Airport.findById(trimmed).lean();
    if (airport) return airport;
  }

  // Sinon recherche par code IATA en majuscules (ex: TUN)
  const airport = await Airport.findOne({ code: trimmed.toUpperCase() }).lean();
  return airport || null;
};

/**
 * Construit les filtres MongoDB pour Declaration (lost)
 */
const buildDeclarationQuery = (criteria, airportDoc, isStaffOrAdmin) => {
  const query = {
    ...getVisibilityQueryFilter(isStaffOrAdmin ? "staff" : "traveler"),
  };

  if (!isStaffOrAdmin) {
    query.status = criteria.status ? criteria.status.toLowerCase() : "open";
  } else if (criteria.status) {
    query.status = criteria.status.toLowerCase();
  }

  // Filtre Aéroport
  if (airportDoc) {
    query["location.airportId"] = airportDoc._id;
  } else if (
    criteria.airportId &&
    /^[0-9a-fA-F]{24}$/.test(criteria.airportId)
  ) {
    query["location.airportId"] = criteria.airportId;
  }

  // Filtre Zone
  const zoneIds =
    criteria.zoneIds || (criteria.zoneId ? [criteria.zoneId] : []);
  if (zoneIds.length > 0) {
    query["location.zone"] = {
      $in: zoneIds.map((z) => new RegExp(`^${z}$`, "i")),
    };
  }

  // Filtre Catégorie
  const categories =
    criteria.categories || (criteria.category ? [criteria.category] : []);
  if (categories.length > 0) {
    query["item.category"] = {
      $in: categories.map((c) => new RegExp(`^${c}$`, "i")),
    };
  }

  // Filtre Couleur
  const colors = criteria.colors || (criteria.color ? [criteria.color] : []);
  if (colors.length > 0) {
    query["item.colors"] = {
      $in: colors.map((c) => new RegExp(`^${c}$`, "i")),
    };
  }

  // Filtre Marque
  const brands = criteria.brands || (criteria.brand ? [criteria.brand] : []);
  if (brands.length > 0) {
    query["item.brand"] = { $in: brands.map((b) => new RegExp(`^${b}$`, "i")) };
  }

  // Filtre Vol
  if (criteria.flightNumber) {
    query.flightNumber = new RegExp(`^${criteria.flightNumber.trim()}$`, "i");
  }

  // Filtre Dates
  if (criteria.dateFrom || criteria.dateTo) {
    query.lostAt = {};
    if (criteria.dateFrom) query.lostAt.$gte = new Date(criteria.dateFrom);
    if (criteria.dateTo) query.lostAt.$lte = new Date(criteria.dateTo);
  }

  // Recherche textuelle q
  if (criteria.q) {
    query.$text = { $search: criteria.q };
  }

  return query;
};

/**
 * Construit les filtres MongoDB pour FoundObject (found)
 */
const buildFoundObjectQuery = (criteria, airportDoc, isStaffOrAdmin) => {
  const query = {
    ...getVisibilityQueryFilter(isStaffOrAdmin ? "staff" : "traveler"),
  };

  if (!isStaffOrAdmin) {
    query.status = criteria.status
      ? criteria.status.toLowerCase()
      : { $in: ["reported", "stored"] };
  } else if (criteria.status) {
    query.status = criteria.status.toLowerCase();
  }

  // Filtre Aéroport
  if (airportDoc) {
    query["foundLocation.airportId"] = airportDoc._id;
  } else if (
    criteria.airportId &&
    /^[0-9a-fA-F]{24}$/.test(criteria.airportId)
  ) {
    query["foundLocation.airportId"] = criteria.airportId;
  }

  // Filtre Zone
  const zoneIds =
    criteria.zoneIds || (criteria.zoneId ? [criteria.zoneId] : []);
  if (zoneIds.length > 0) {
    query["foundLocation.zone"] = {
      $in: zoneIds.map((z) => new RegExp(`^${z}$`, "i")),
    };
  }

  // Filtre Catégorie
  const categories =
    criteria.categories || (criteria.category ? [criteria.category] : []);
  if (categories.length > 0) {
    query["item.category"] = {
      $in: categories.map((c) => new RegExp(`^${c}$`, "i")),
    };
  }

  // Filtre Couleur
  const colors = criteria.colors || (criteria.color ? [criteria.color] : []);
  if (colors.length > 0) {
    query["item.colors"] = {
      $in: colors.map((c) => new RegExp(`^${c}$`, "i")),
    };
  }

  // Filtre Marque
  const brands = criteria.brands || (criteria.brand ? [criteria.brand] : []);
  if (brands.length > 0) {
    query["item.brand"] = { $in: brands.map((b) => new RegExp(`^${b}$`, "i")) };
  }

  // Filtre Dates
  if (criteria.dateFrom || criteria.dateTo) {
    query.foundAt = {};
    if (criteria.dateFrom) query.foundAt.$gte = new Date(criteria.dateFrom);
    if (criteria.dateTo) query.foundAt.$lte = new Date(criteria.dateTo);
  }

  // Recherche textuelle q
  if (criteria.q) {
    query.$text = { $search: criteria.q };
  }

  return query;
};

/**
 * Construit l'objet de tri
 */
const buildSortQuery = (sortParam, hasText) => {
  if (hasText && sortParam === "relevance") {
    return { score: { $meta: "textScore" }, _id: -1 };
  }
  switch (sortParam) {
    case "createdAt":
      return { createdAt: 1, _id: 1 };
    case "-date":
      return { lostAt: -1, foundAt: -1, _id: -1 };
    case "date":
      return { lostAt: 1, foundAt: 1, _id: 1 };
    case "-createdAt":
    default:
      return { createdAt: -1, _id: -1 };
  }
};

/**
 * Calcule jusqu'à 3 indices (hints) si aucun résultat n'est trouvé
 */
const computeHints = async (
  criteria,
  airportDoc,
  isStaffOrAdmin,
  searchType,
) => {
  const hints = [];
  const filtersToTest = [
    { key: "color", pluralKey: "colors" },
    { key: "brand", pluralKey: "brands" },
    { key: "category", pluralKey: "categories" },
    { key: "zoneId", pluralKey: "zoneIds" },
    { key: "airportId" },
  ];

  for (const f of filtersToTest) {
    if (criteria[f.key] || (f.pluralKey && criteria[f.pluralKey]?.length > 0)) {
      const relaxed = { ...criteria };
      delete relaxed[f.key];
      if (f.pluralKey) delete relaxed[f.pluralKey];

      let count = 0;
      if (searchType === "lost" || searchType === "all") {
        const q = buildDeclarationQuery(
          relaxed,
          f.key === "airportId" ? null : airportDoc,
          isStaffOrAdmin,
        );
        count += await Declaration.countDocuments(q).maxTimeMS(2000);
      }
      if (searchType === "found" || searchType === "all") {
        const q = buildFoundObjectQuery(
          relaxed,
          f.key === "airportId" ? null : airportDoc,
          isStaffOrAdmin,
        );
        count += await FoundObject.countDocuments(q).maxTimeMS(2000);
      }

      if (count > 0) {
        hints.push({ remove: f.key, count });
        if (hints.length >= 3) break;
      }
    }
  }

  return hints;
};

/**
 * Moteur principal de recherche
 */
export const searchDeclarations = async ({ criteria = {}, user = {} }) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";
  const requestedType = (criteria.type || "").toLowerCase();

  // Détermination du type cible selon le rôle
  let searchType = "all";
  if (requestedType === "lost") {
    searchType = "lost";
  } else if (requestedType === "found") {
    searchType = "found";
  } else if (!isStaffOrAdmin) {
    // Règle voyageur : par défaut type opposé (objets trouvés)
    searchType = "found";
  }

  // Résolution aéroport
  const airportDoc = await resolveAirport(criteria.airportId);

  const page = Math.max(1, parseInt(criteria.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(criteria.limit, 10) || 10));
  const skip = (page - 1) * limit;
  const sort = buildSortQuery(criteria.sort, !!criteria.q);
  const cursorData = decodeCursor(criteria.cursor);

  let results = [];
  let total = 0;

  if (searchType === "lost") {
    const query = buildDeclarationQuery(criteria, airportDoc, isStaffOrAdmin);
    if (cursorData && sort.createdAt === -1) {
      query.$or = [
        { createdAt: { $lt: new Date(cursorData.createdAt) } },
        {
          createdAt: new Date(cursorData.createdAt),
          _id: { $lt: cursorData.id },
        },
      ];
    }
    const projection = criteria.q ? { score: { $meta: "textScore" } } : {};
    total = await Declaration.countDocuments(query).maxTimeMS(5000);
    results = await Declaration.find(query, projection)
      .sort(sort)
      .skip(cursorData ? 0 : skip)
      .limit(limit)
      .lean()
      .maxTimeMS(5000);
    results = results.map((d) => ({ ...d, type: "lost" }));
  } else if (searchType === "found") {
    const query = buildFoundObjectQuery(criteria, airportDoc, isStaffOrAdmin);
    if (cursorData && sort.createdAt === -1) {
      query.$or = [
        { createdAt: { $lt: new Date(cursorData.createdAt) } },
        {
          createdAt: new Date(cursorData.createdAt),
          _id: { $lt: cursorData.id },
        },
      ];
    }
    const projection = criteria.q ? { score: { $meta: "textScore" } } : {};
    total = await FoundObject.countDocuments(query).maxTimeMS(5000);
    results = await FoundObject.find(query, projection)
      .sort(sort)
      .skip(cursorData ? 0 : skip)
      .limit(limit)
      .lean()
      .maxTimeMS(5000);
    results = results.map((d) => ({ ...d, type: "found" }));
  } else {
    // searchType === 'all' (staff / admin)
    const declQuery = buildDeclarationQuery(
      criteria,
      airportDoc,
      isStaffOrAdmin,
    );
    const foundQuery = buildFoundObjectQuery(
      criteria,
      airportDoc,
      isStaffOrAdmin,
    );

    const [declCount, foundCount] = await Promise.all([
      Declaration.countDocuments(declQuery).maxTimeMS(5000),
      FoundObject.countDocuments(foundQuery).maxTimeMS(5000),
    ]);
    total = declCount + foundCount;

    const [declList, foundList] = await Promise.all([
      Declaration.find(declQuery)
        .sort(sort)
        .limit(skip + limit)
        .lean()
        .maxTimeMS(5000),
      FoundObject.find(foundQuery)
        .sort(sort)
        .limit(skip + limit)
        .lean()
        .maxTimeMS(5000),
    ]);

    const combined = [
      ...declList.map((d) => ({ ...d, type: "lost" })),
      ...foundList.map((d) => ({ ...d, type: "found" })),
    ];

    // Tri en mémoire de la liste fusionnée
    combined.sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return sort.createdAt === 1 ? dateA - dateB : dateB - dateA;
    });

    results = combined.slice(skip, skip + limit);
  }

  // Formatage des données selon le rôle (sérialisation étanche)
  const formattedData = results.map((doc) =>
    isStaffOrAdmin ? formatAgentView(doc) : formatPublicView(doc),
  );

  const totalPages = Math.ceil(total / limit) || 1;
  const hasNext = page < totalPages;
  const lastItem = results[results.length - 1];
  const nextCursor = hasNext && lastItem ? encodeCursor(lastItem) : null;

  // Calcul des hints en cas de 0 résultat
  let hints = undefined;
  if (total === 0) {
    hints = await computeHints(
      criteria,
      airportDoc,
      isStaffOrAdmin,
      searchType,
    );
  }

  return {
    success: true,
    data: formattedData,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext,
      totalCapped: Math.min(total, 10000),
      nextCursor,
    },
    ...(hints && hints.length > 0 ? { hints } : {}),
  };
};

/**
 * Récupère les valeurs disponibles pour les filtres (GET /api/search/filters)
 */
export const getAvailableFilters = async () => {
  const [categoriesDecl, categoriesFound, colorsDecl, colorsFound, airports] =
    await Promise.all([
      Declaration.distinct("item.category", { deletedAt: null }),
      FoundObject.distinct("item.category", { deletedAt: null }),
      Declaration.distinct("item.colors", { deletedAt: null }),
      FoundObject.distinct("item.colors", { deletedAt: null }),
      Airport.find({ isActive: true }).select("code name city country").lean(),
    ]);

  const uniqueCategories = Array.from(
    new Set([...categoriesDecl, ...categoriesFound]),
  )
    .filter(Boolean)
    .sort();
  const uniqueColors = Array.from(new Set([...colorsDecl, ...colorsFound]))
    .filter(Boolean)
    .sort();

  return {
    types: ["LOST", "FOUND"],
    statuses: [
      "OPEN",
      "MATCHING",
      "RESOLVED",
      "CLOSED",
      "REPORTED",
      "STORED",
      "CLAIMED",
      "RETURNED",
    ],
    categories: uniqueCategories,
    colors: uniqueColors,
    airports: airports.map((a) => ({
      id: a.code,
      name: a.name,
      city: a.city,
      country: a.country,
    })),
  };
};

/**
 * Exécute le pipeline $facet sur un modèle donné (Declaration ou FoundObject)
 */
const runFacetAggregation = async (
  Model,
  buildQueryFn,
  zoneField,
  {
    initialMatch,
    catCriteria,
    colorCriteria,
    statusCriteria,
    zoneCriteria,
    airportDoc,
    isStaffOrAdmin,
  },
) => {
  const catMatch = buildQueryFn(catCriteria, airportDoc, isStaffOrAdmin);
  const colorMatch = buildQueryFn(colorCriteria, airportDoc, isStaffOrAdmin);
  const statusMatch = buildQueryFn(statusCriteria, airportDoc, isStaffOrAdmin);
  const zoneMatch = buildQueryFn(zoneCriteria, airportDoc, isStaffOrAdmin);

  const [facetResults] = await Model.aggregate([
    { $match: initialMatch },
    {
      $facet: {
        categories: [
          { $match: catMatch },
          { $group: { _id: "$item.category", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ],
        colors: [
          { $match: colorMatch },
          { $unwind: "$item.colors" },
          { $group: { _id: "$item.colors", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ],
        statuses: [
          { $match: statusMatch },
          { $group: { _id: "$status", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
        zones: [
          { $match: zoneMatch },
          { $group: { _id: `$${zoneField}`, count: { $sum: 1 } } },
          { $match: { _id: { $ne: "" } } },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ],
      },
    },
  ]);

  return {
    categories: facetResults.categories.map((c) => ({
      value: c._id,
      count: c.count,
    })),
    colors: facetResults.colors.map((c) => ({ value: c._id, count: c.count })),
    statuses: facetResults.statuses.map((s) => ({
      value: s._id,
      count: s.count,
    })),
    zones: facetResults.zones.map((z) => ({ value: z._id, count: z.count })),
  };
};

/**
 * Fusionne les compteurs de deux listes de facettes identiques
 */
const mergeFacetItems = (listA, listB, limit = 20) => {
  const map = new Map();
  for (const item of [...listA, ...listB]) {
    if (item.value === null || item.value === undefined) continue;
    map.set(item.value, (map.get(item.value) || 0) + item.count);
  }
  const merged = Array.from(map.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);
  return limit ? merged.slice(0, limit) : merged;
};

/**
 * Calcul des facettes avec agrégation $facet (GET /api/search/facets)
 * Règle : le compteur d'un groupe ignore son propre filtre.
 */
export const getSearchFacets = async ({ criteria = {}, user = {} }) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";
  const airportDoc = await resolveAirport(criteria.airportId);

  const requestedType = (criteria.type || "lost").toLowerCase();
  const facetType = ["lost", "found", "all"].includes(requestedType)
    ? requestedType
    : "lost";

  // Filtre initial en tête de pipeline (visibilité + recherche textuelle $text avant $facet)
  const initialMatch = {
    ...getVisibilityQueryFilter(isStaffOrAdmin ? "staff" : "traveler"),
  };
  if (criteria.q && criteria.q.trim()) {
    initialMatch.$text = { $search: criteria.q.trim() };
  }

  // Pour chaque groupe, on crée la requête sans le filtre du groupe et sans $text
  const baseCriteria = { ...criteria };
  delete baseCriteria.q;

  const catCriteria = { ...baseCriteria };
  delete catCriteria.category;
  delete catCriteria.categories;

  const colorCriteria = { ...baseCriteria };
  delete colorCriteria.color;
  delete colorCriteria.colors;

  const statusCriteria = { ...baseCriteria };
  delete statusCriteria.status;

  const zoneCriteria = { ...baseCriteria };
  delete zoneCriteria.zoneId;
  delete zoneCriteria.zoneIds;

  const facetParams = {
    initialMatch,
    catCriteria,
    colorCriteria,
    statusCriteria,
    zoneCriteria,
    airportDoc,
    isStaffOrAdmin,
  };

  if (facetType === "lost") {
    return runFacetAggregation(
      Declaration,
      buildDeclarationQuery,
      "location.zone",
      facetParams,
    );
  }

  if (facetType === "found") {
    return runFacetAggregation(
      FoundObject,
      buildFoundObjectQuery,
      "foundLocation.zone",
      facetParams,
    );
  }

  // facetType === "all" : agrégation en parallèle et fusion des compteurs
  const [lostFacets, foundFacets] = await Promise.all([
    runFacetAggregation(
      Declaration,
      buildDeclarationQuery,
      "location.zone",
      facetParams,
    ),
    runFacetAggregation(
      FoundObject,
      buildFoundObjectQuery,
      "foundLocation.zone",
      facetParams,
    ),
  ]);

  return {
    categories: mergeFacetItems(
      lostFacets.categories,
      foundFacets.categories,
      20,
    ),
    colors: mergeFacetItems(lostFacets.colors, foundFacets.colors, 20),
    statuses: mergeFacetItems(lostFacets.statuses, foundFacets.statuses, null),
    zones: mergeFacetItems(lostFacets.zones, foundFacets.zones, 20),
  };
};

export default {
  encodeCursor,
  decodeCursor,
  resolveAirport,
  searchDeclarations,
  getAvailableFilters,
  getSearchFacets,
};
