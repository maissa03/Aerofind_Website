import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { calculateMatchScore } from "./scoring.js";
import { resolveAirport } from "./searchService.js";
import {
  formatPublicView,
  formatAgentView,
  getVisibilityQueryFilter,
} from "./visibility.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Chargement du dictionnaire de recherche
const dictPath = path.resolve(__dirname, "../../config/searchDictionary.json");
const dictionary = JSON.parse(fs.readFileSync(dictPath, "utf-8"));

/**
 * Fonction pure pour extraire une date relative d'un texte
 */
export const parseRelativeDate = (text = "", now = new Date()) => {
  const lower = text.toLowerCase().trim();

  // Aujourd'hui / Today
  if (lower.includes("aujourd'hui") || lower.includes("today")) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { dateFrom: start, dateTo: end, text: "today" };
  }

  // Hier / Yesterday
  if (lower.includes("hier") || lower.includes("yesterday")) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const start = new Date(yesterday);
    start.setHours(0, 0, 0, 0);
    const end = new Date(yesterday);
    end.setHours(23, 59, 59, 999);
    return { dateFrom: start, dateTo: end, text: "yesterday" };
  }

  // Avant-hier / Day before yesterday
  if (lower.includes("avant-hier") || lower.includes("day before yesterday")) {
    const d = new Date(now);
    d.setDate(d.getDate() - 2);
    const start = new Date(d);
    start.setHours(0, 0, 0, 0);
    const end = new Date(d);
    end.setHours(23, 59, 59, 999);
    return { dateFrom: start, dateTo: end, text: "day before yesterday" };
  }

  // Cette semaine / This week
  if (lower.includes("cette semaine") || lower.includes("this week")) {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
    return { dateFrom: start, dateTo: now, text: "this week" };
  }

  // La semaine dernière / Last week
  if (lower.includes("semaine dernière") || lower.includes("last week")) {
    const end = new Date(now);
    end.setDate(end.getDate() - 7);
    const start = new Date(now);
    start.setDate(start.getDate() - 14);
    return { dateFrom: start, dateTo: end, text: "last week" };
  }

  // Il y a N jours / N days ago
  const daysAgoFr = lower.match(/il y a (\d+)\s*jours?/);
  if (daysAgoFr) {
    const days = parseInt(daysAgoFr[1], 10);
    const target = new Date(now);
    target.setDate(target.getDate() - days);
    const start = new Date(target);
    start.setHours(0, 0, 0, 0);
    const end = new Date(target);
    end.setHours(23, 59, 59, 999);
    return { dateFrom: start, dateTo: end, text: `${days} days ago` };
  }

  const daysAgoEn = lower.match(/(\d+)\s*days?\s*ago/);
  if (daysAgoEn) {
    const days = parseInt(daysAgoEn[1], 10);
    const target = new Date(now);
    target.setDate(target.getDate() - days);
    const start = new Date(target);
    start.setHours(0, 0, 0, 0);
    const end = new Date(target);
    end.setHours(23, 59, 59, 999);
    return { dateFrom: start, dateTo: end, text: `${days} days ago` };
  }

  // Format ISO YYYY-MM-DD
  const isoMatch = lower.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const date = new Date(
      parseInt(isoMatch[1], 10),
      parseInt(isoMatch[2], 10) - 1,
      parseInt(isoMatch[3], 10),
    );
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    return {
      dateFrom: start,
      dateTo: end,
      text: date.toISOString().slice(0, 10),
    };
  }

  return null;
};

/**
 * Interprète une phrase en langage naturel et extrait les critères
 */
export const interpretQuery = (text = "") => {
  const lower = text.toLowerCase();
  const matchedCriteria = [];
  const interpretation = {
    originalText: text,
    type: null,
    category: null,
    colors: [],
    brand: null,
    airportCode: null,
    date: null,
  };

  // 1. Détection du type (lost ou found)
  for (const [tKey, synonyms] of Object.entries(dictionary.types)) {
    if (synonyms.some((syn) => new RegExp(`\\b${syn}\\b`, "i").test(lower))) {
      interpretation.type = tKey;
      matchedCriteria.push("type");
      break;
    }
  }

  // 2. Détection de la catégorie
  for (const [catName, synonyms] of Object.entries(dictionary.categories)) {
    if (synonyms.some((syn) => new RegExp(`\\b${syn}\\b`, "i").test(lower))) {
      interpretation.category = catName;
      matchedCriteria.push("category");
      break;
    }
  }

  // 3. Détection des couleurs
  for (const [colorName, synonyms] of Object.entries(dictionary.colors)) {
    if (synonyms.some((syn) => new RegExp(`\\b${syn}\\b`, "i").test(lower))) {
      interpretation.colors.push(colorName);
    }
  }
  if (interpretation.colors.length > 0) {
    matchedCriteria.push("color");
  }

  // 4. Détection de la marque
  for (const [brandName, synonyms] of Object.entries(dictionary.brands)) {
    if (synonyms.some((syn) => new RegExp(`\\b${syn}\\b`, "i").test(lower))) {
      interpretation.brand = brandName;
      matchedCriteria.push("brand");
      break;
    }
  }

  // 5. Détection de l'aéroport
  for (const [code, synonyms] of Object.entries(dictionary.airports)) {
    if (synonyms.some((syn) => new RegExp(`\\b${syn}\\b`, "i").test(lower))) {
      interpretation.airportCode = code;
      matchedCriteria.push("airport");
      break;
    }
  }

  // 6. Détection de date
  const parsedDate = parseRelativeDate(text);
  if (parsedDate) {
    interpretation.date = parsedDate;
    matchedCriteria.push("date");
  }

  return {
    interpretation,
    matchedCriteria,
    isRecognized: matchedCriteria.length > 0,
  };
};

/**
 * Exécute la recherche en langage naturel avec présélection et re-ranking
 */
export const searchByNaturalLanguage = async ({
  text,
  language = "fr",
  type,
  airportId,
  user = {},
}) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";
  const { interpretation, matchedCriteria, isRecognized } =
    interpretQuery(text);

  // Surcharges éventuelles par les paramètres explicites
  if (type) interpretation.type = type.toLowerCase();
  if (airportId) interpretation.airportCode = airportId.toUpperCase();

  // Détermination de la collection cible : si voyageur et type non défini, opposé
  let targetType = interpretation.type || (isStaffOrAdmin ? "all" : "found");
  if (!isStaffOrAdmin && !interpretation.type) {
    targetType = "found";
  }

  const airportDoc = await resolveAirport(interpretation.airportCode);
  const visibilityFilter = getVisibilityQueryFilter(
    isStaffOrAdmin ? "staff" : "traveler",
  );

  let candidates = [];

  // Si au moins un critère est reconnu, filtrage structuré MongoDB
  if (isRecognized) {
    const buildMongoFilter = (isFound) => {
      const q = { ...visibilityFilter };
      if (!isStaffOrAdmin) {
        q.status = isFound ? { $in: ["reported", "stored"] } : "open";
      }
      if (airportDoc) {
        if (isFound) q["foundLocation.airportId"] = airportDoc._id;
        else q["location.airportId"] = airportDoc._id;
      }
      if (interpretation.category) {
        q["item.category"] = new RegExp(`^${interpretation.category}$`, "i");
      }
      if (interpretation.colors.length > 0) {
        q["item.colors"] = { $in: interpretation.colors };
      }
      if (interpretation.brand) {
        q["item.brand"] = new RegExp(`^${interpretation.brand}$`, "i");
      }
      if (interpretation.date) {
        const dateField = isFound ? "foundAt" : "lostAt";
        q[dateField] = {};
        if (interpretation.date.dateFrom)
          q[dateField].$gte = interpretation.date.dateFrom;
        if (interpretation.date.dateTo)
          q[dateField].$lte = interpretation.date.dateTo;
      }
      return q;
    };

    if (targetType === "lost" || targetType === "all") {
      const decls = await Declaration.find(buildMongoFilter(false))
        .limit(200)
        .lean();
      candidates.push(...decls.map((d) => ({ ...d, type: "lost" })));
    }
    if (targetType === "found" || targetType === "all") {
      const founds = await FoundObject.find(buildMongoFilter(true))
        .limit(200)
        .lean();
      candidates.push(...founds.map((f) => ({ ...f, type: "found" })));
    }
  }

  // Fallback si aucun critère reconnu ou 0 résultat : recherche textuelle $text
  if (candidates.length === 0) {
    const baseTextQuery = {
      ...visibilityFilter,
      $text: { $search: text },
    };

    if (targetType === "lost" || targetType === "all") {
      const declTextQuery = {
        ...baseTextQuery,
        ...(isStaffOrAdmin ? {} : { status: "open" }),
        ...(airportDoc ? { "location.airportId": airportDoc._id } : {}),
      };
      const decls = await Declaration.find(declTextQuery).limit(100).lean();
      candidates.push(...decls.map((d) => ({ ...d, type: "lost" })));
    }
    if (targetType === "found" || targetType === "all") {
      const foundTextQuery = {
        ...baseTextQuery,
        ...(isStaffOrAdmin ? {} : { status: { $in: ["reported", "stored"] } }),
        ...(airportDoc ? { "foundLocation.airportId": airportDoc._id } : {}),
      };
      const founds = await FoundObject.find(foundTextQuery).limit(100).lean();
      candidates.push(...founds.map((f) => ({ ...f, type: "found" })));
    }
  }

  // Re-ranking des candidats via scoring.js
  const mockQueryItem = {
    category: interpretation.category,
    colors: interpretation.colors,
    brand: interpretation.brand,
    description: text,
    location: { airportId: airportDoc?.code || interpretation.airportCode },
    date: interpretation.date?.dateFrom || new Date(),
  };

  const scoredResults = candidates.map((c) => {
    const scoreResult = calculateMatchScore(mockQueryItem, c);
    return {
      id: c._id.toString(),
      score: scoreResult.score,
      confidence: scoreResult.confidence,
      matchedCriteria: scoreResult.matchedSignals || matchedCriteria,
      data: isStaffOrAdmin ? formatAgentView(c) : formatPublicView(c),
    };
  });

  // Tri par score décroissant
  scoredResults.sort((a, b) => b.score - a.score);

  return {
    success: true,
    data: scoredResults.slice(0, 20),
    interpretation: {
      text,
      language,
      extracted: interpretation,
      matchedCriteria,
    },
    pagination: {
      page: 1,
      limit: 20,
      total: scoredResults.length,
      totalPages: 1,
      hasNext: false,
    },
  };
};

export default {
  parseRelativeDate,
  interpretQuery,
  searchByNaturalLanguage,
};
