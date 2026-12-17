import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import Airport from "../../models/Airport.js";
import { resolveAirport } from "./searchService.js";

/**
 * Neutralise les formules dans les cellules CSV pour prévenir l'injection CSV (CSV Injection / Formula Injection)
 * Préfixe une apostrophe ' si la chaîne commence par =, +, -, @, \t, \r
 */
export const sanitizeCsvCell = (val) => {
  if (val == null) return '""';
  let str = String(val).replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str}"`;
};

/**
 * Exporte les déclarations en streaming CSV (jusqu'à 5000 lignes)
 */
export const streamDeclarationsCsv = async ({ criteria = {}, res }) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="declarations-export-${Date.now()}.csv"`,
  );

  // En-têtes CSV
  const headers = [
    "ID",
    "Type",
    "Categorie",
    "Titre",
    "Marque",
    "Couleurs",
    "Aeroport",
    "Zone",
    "NumeroVol",
    "Date",
    "Statut",
    "DateCreation",
  ];

  res.write(headers.map(sanitizeCsvCell).join(",") + "\r\n");

  const airportDoc = await resolveAirport(criteria.airportId);
  const requestedType = (criteria.type || "all").toLowerCase();

  let count = 0;
  const maxRows = 5000;

  // 1. Export depuis Declaration (lost)
  if (requestedType === "lost" || requestedType === "all") {
    const declQuery = { deletedAt: null };
    if (airportDoc) {
      declQuery["location.airportId"] = airportDoc._id;
    } else if (
      criteria.airportId &&
      /^[0-9a-fA-F]{24}$/.test(criteria.airportId)
    ) {
      declQuery["location.airportId"] = criteria.airportId;
    }

    const zoneIds =
      criteria.zoneIds || (criteria.zoneId ? [criteria.zoneId] : []);
    if (zoneIds.length > 0) {
      declQuery["location.zone"] = {
        $in: zoneIds.map((z) => new RegExp(`^${z}$`, "i")),
      };
    }

    const categories =
      criteria.categories || (criteria.category ? [criteria.category] : []);
    if (categories.length > 0) {
      declQuery["item.category"] = {
        $in: categories.map((c) => new RegExp(`^${c}$`, "i")),
      };
    }

    const colors = criteria.colors || (criteria.color ? [criteria.color] : []);
    if (colors.length > 0) {
      declQuery["item.colors"] = {
        $in: colors.map((c) => new RegExp(`^${c}$`, "i")),
      };
    }

    const brands = criteria.brands || (criteria.brand ? [criteria.brand] : []);
    if (brands.length > 0) {
      declQuery["item.brand"] = {
        $in: brands.map((b) => new RegExp(`^${b}$`, "i")),
      };
    }

    if (criteria.flightNumber) {
      declQuery.flightNumber = new RegExp(
        `^${criteria.flightNumber.trim()}$`,
        "i",
      );
    }

    if (criteria.dateFrom || criteria.dateTo) {
      declQuery.lostAt = {};
      if (criteria.dateFrom)
        declQuery.lostAt.$gte = new Date(criteria.dateFrom);
      if (criteria.dateTo) declQuery.lostAt.$lte = new Date(criteria.dateTo);
    }

    if (criteria.status) declQuery.status = criteria.status.toLowerCase();

    if (criteria.q && criteria.q.trim()) {
      declQuery.$text = { $search: criteria.q.trim() };
    }

    const cursor = Declaration.find(declQuery)
      .populate("location.airportId", "code name")
      .sort({ createdAt: -1 })
      .lean()
      .cursor();

    for await (const doc of cursor) {
      if (count >= maxRows) break;
      count++;

      const item = doc.item || {};
      const loc = doc.location || {};
      const airportCode = loc.airportId?.code || "";

      const row = [
        doc._id.toString(),
        "LOST",
        item.category || "",
        item.title || item.category || "",
        item.brand || "",
        (item.colors || []).join("; "),
        airportCode,
        loc.zone || "",
        doc.flightNumber || "",
        doc.lostAt ? new Date(doc.lostAt).toISOString() : "",
        doc.status || "",
        doc.createdAt ? new Date(doc.createdAt).toISOString() : "",
      ];

      res.write(row.map(sanitizeCsvCell).join(",") + "\r\n");
    }
  }

  // 2. Export depuis FoundObject (found)
  if (
    (requestedType === "found" || requestedType === "all") &&
    count < maxRows
  ) {
    const foundQuery = { deletedAt: null };
    if (airportDoc) {
      foundQuery["foundLocation.airportId"] = airportDoc._id;
    } else if (
      criteria.airportId &&
      /^[0-9a-fA-F]{24}$/.test(criteria.airportId)
    ) {
      foundQuery["foundLocation.airportId"] = criteria.airportId;
    }

    const zoneIds =
      criteria.zoneIds || (criteria.zoneId ? [criteria.zoneId] : []);
    if (zoneIds.length > 0) {
      foundQuery["foundLocation.zone"] = {
        $in: zoneIds.map((z) => new RegExp(`^${z}$`, "i")),
      };
    }

    const categories =
      criteria.categories || (criteria.category ? [criteria.category] : []);
    if (categories.length > 0) {
      foundQuery["item.category"] = {
        $in: categories.map((c) => new RegExp(`^${c}$`, "i")),
      };
    }

    const colors = criteria.colors || (criteria.color ? [criteria.color] : []);
    if (colors.length > 0) {
      foundQuery["item.colors"] = {
        $in: colors.map((c) => new RegExp(`^${c}$`, "i")),
      };
    }

    const brands = criteria.brands || (criteria.brand ? [criteria.brand] : []);
    if (brands.length > 0) {
      foundQuery["item.brand"] = {
        $in: brands.map((b) => new RegExp(`^${b}$`, "i")),
      };
    }

    if (criteria.dateFrom || criteria.dateTo) {
      foundQuery.foundAt = {};
      if (criteria.dateFrom)
        foundQuery.foundAt.$gte = new Date(criteria.dateFrom);
      if (criteria.dateTo) foundQuery.foundAt.$lte = new Date(criteria.dateTo);
    }

    if (criteria.status) foundQuery.status = criteria.status.toLowerCase();

    if (criteria.q && criteria.q.trim()) {
      foundQuery.$text = { $search: criteria.q.trim() };
    }

    const cursor = FoundObject.find(foundQuery)
      .populate("foundLocation.airportId", "code name")
      .sort({ createdAt: -1 })
      .lean()
      .cursor();

    for await (const doc of cursor) {
      if (count >= maxRows) break;
      count++;

      const item = doc.item || {};
      const loc = doc.foundLocation || {};
      const airportCode = loc.airportId?.code || "";

      const row = [
        doc._id.toString(),
        "FOUND",
        item.category || "",
        item.title || item.category || "",
        item.brand || "",
        (item.colors || []).join("; "),
        airportCode,
        loc.zone || "",
        "", // Pas de numéro de vol obligatoire sur objet trouvé
        doc.foundAt ? new Date(doc.foundAt).toISOString() : "",
        doc.status || "",
        doc.createdAt ? new Date(doc.createdAt).toISOString() : "",
      ];

      res.write(row.map(sanitizeCsvCell).join(",") + "\r\n");
    }
  }

  res.end();
};

export default {
  sanitizeCsvCell,
  streamDeclarationsCsv,
};
