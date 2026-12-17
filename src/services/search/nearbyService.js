import mongoose from "mongoose";
import Zone from "../../models/Zone.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import { resolveAirport } from "./searchService.js";
import {
  formatPublicView,
  formatAgentView,
  getVisibilityQueryFilter,
} from "./visibility.js";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Recherche géographique à proximité via l'index 2dsphere de Zone
 */
export const searchNearby = async ({
  lat,
  lng,
  radius = 500,
  airportId,
  type,
  category,
  user,
  page = 1,
  limit = 10,
}) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";
  const maxDistance = Math.min(5000, Math.max(1, parseInt(radius, 10) || 500));

  const geoNearQuery = { isActive: true };
  if (airportId) {
    const airportDoc = await resolveAirport(airportId);
    if (airportDoc) {
      geoNearQuery.airportId = airportDoc._id;
    } else if (/^[0-9a-fA-F]{24}$/.test(airportId.trim())) {
      geoNearQuery.airportId = new mongoose.Types.ObjectId(airportId.trim());
    } else {
      return {
        success: true,
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 1,
          hasNext: false,
        },
      };
    }
  }

  // 1. Agrégation géospatiale $geoNear sur les zones actives
  const nearbyZones = await Zone.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [parseFloat(lng), parseFloat(lat)],
        },
        distanceField: "distanceMeters",
        maxDistance,
        spherical: true,
        query: geoNearQuery,
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        code: 1,
        type: 1,
        airportId: 1,
        distanceMeters: 1,
      },
    },
    { $limit: 20 },
  ]);

  if (!nearbyZones || nearbyZones.length === 0) {
    return {
      success: true,
      data: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 1,
        hasNext: false,
      },
    };
  }

  // Création d'une map (airportId:nom/code/id de zone) -> distanceMeters
  // et de conditions $or liant chaque zone à son airportId pour éviter les collisions inter-aéroports
  const zoneDistanceMap = new Map();
  const declZoneOrConditions = [];
  const foundZoneOrConditions = [];

  for (const z of nearbyZones) {
    const dist = Math.round(z.distanceMeters);
    const airportKey = z.airportId ? z.airportId.toString() : "";
    const zoneRegexes = [];

    if (z.name) {
      zoneDistanceMap.set(`${airportKey}:${z.name.toLowerCase()}`, dist);
      zoneRegexes.push(new RegExp(`^${escapeRegex(z.name)}$`, "i"));
    }
    if (z.code) {
      zoneDistanceMap.set(`${airportKey}:${z.code.toLowerCase()}`, dist);
      zoneRegexes.push(new RegExp(`^${escapeRegex(z.code)}$`, "i"));
    }
    zoneDistanceMap.set(`${airportKey}:${z._id.toString()}`, dist);

    if (zoneRegexes.length > 0) {
      const zoneMatcher =
        zoneRegexes.length === 1 ? zoneRegexes[0] : { $in: zoneRegexes };
      declZoneOrConditions.push({
        "location.airportId": z.airportId,
        "location.zone": zoneMatcher,
      });
      foundZoneOrConditions.push({
        "foundLocation.airportId": z.airportId,
        "foundLocation.zone": zoneMatcher,
      });
    }
  }

  // 2. Recherche des objets dans ces zones
  const visibilityFilter = getVisibilityQueryFilter(
    isStaffOrAdmin ? "staff" : "traveler",
  );

  const requestedType = (type || "").toLowerCase();
  let targetType = "all";
  if (requestedType === "lost") {
    targetType = "lost";
  } else if (requestedType === "found") {
    targetType = "found";
  } else if (!isStaffOrAdmin) {
    targetType = "found";
  }

  let decls = [];
  let founds = [];

  if (
    (targetType === "lost" || targetType === "all") &&
    declZoneOrConditions.length > 0
  ) {
    decls = await Declaration.find({
      ...visibilityFilter,
      ...(isStaffOrAdmin ? {} : { status: "open" }),
      ...(category ? { "item.category": category } : {}),
      $or: declZoneOrConditions,
    })
      .limit(100)
      .lean();
  }

  if (
    (targetType === "found" || targetType === "all") &&
    foundZoneOrConditions.length > 0
  ) {
    founds = await FoundObject.find({
      ...visibilityFilter,
      ...(isStaffOrAdmin ? {} : { status: { $in: ["reported", "stored"] } }),
      ...(category ? { "item.category": category } : {}),
      $or: foundZoneOrConditions,
    })
      .limit(100)
      .lean();
  }

  // 3. Attribution de la distance en mètres
  const allResults = [];

  for (const d of decls) {
    const airportKey = d.location?.airportId
      ? d.location.airportId.toString()
      : "";
    const zoneStr = (d.location?.zone || "").toLowerCase();
    const distanceMeters =
      zoneDistanceMap.get(`${airportKey}:${zoneStr}`) ?? maxDistance;
    allResults.push({
      doc: { ...d, type: "lost" },
      distanceMeters,
    });
  }

  for (const f of founds) {
    const airportKey = f.foundLocation?.airportId
      ? f.foundLocation.airportId.toString()
      : "";
    const zoneStr = (f.foundLocation?.zone || "").toLowerCase();
    const distanceMeters =
      zoneDistanceMap.get(`${airportKey}:${zoneStr}`) ?? maxDistance;
    allResults.push({
      doc: { ...f, type: "found" },
      distanceMeters,
    });
  }

  // Tri par distance croissante
  allResults.sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Pagination
  const total = allResults.length;
  const skip = (page - 1) * limit;
  const paginated = allResults.slice(skip, skip + limit);

  const formattedData = paginated.map((item) => {
    const serialized = isStaffOrAdmin
      ? formatAgentView(item.doc)
      : formatPublicView(item.doc);
    return {
      ...serialized,
      distanceMeters: item.distanceMeters,
    };
  });

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    success: true,
    data: formattedData,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  };
};

export default {
  searchNearby,
};
