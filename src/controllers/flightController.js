import Declaration from "../models/Declaration.js";
import Case from "../models/Case.js";
import FoundObject from "../models/FoundObject.js";
import { formatAgentView } from "../services/search/visibility.js";

/**
 * GET /api/flights/search
 * Déclarée avant /:flightNumber
 */
export const searchFlights = async (req, res, next) => {
  /* #swagger.tags = ['Flights']
     #swagger.summary = 'Rechercher des vols'
     #swagger.description = 'Recherche publique des vols par numéro, aéroport de départ ou d\'arrivée et date.'
     #swagger.parameters['flightNumber'] = { in: 'query', type: 'string', example: 'TU720', description: 'Numéro de vol' }
     #swagger.parameters['departureAirport'] = { in: 'query', type: 'string', example: 'TUN', description: 'Aéroport de départ (IATA)' }
     #swagger.parameters['arrivalAirport'] = { in: 'query', type: 'string', example: 'ORY', description: 'Aéroport d\'arrivée (IATA)' }
     #swagger.parameters['date'] = { in: 'query', type: 'string', format: 'date-time', example: '2026-11-20T00:00:00.000Z', description: 'Date du vol' }
     #swagger.responses[200] = { description: 'Vols correspondants retournés' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Critères invalides' }
  */
  const { q, airportId, page = 1, limit = 10 } = req.validated?.query || req.query || {};
  const regex = new RegExp(q.trim(), "i");

  const match = {
    flightNumber: regex,
    deletedAt: null,
  };

  const flights = await Declaration.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$flightNumber",
        declarationsCount: { $sum: 1 },
        lastDate: { $max: "$lostAt" },
        airportId: { $first: "$location.airportId" },
      },
    },
    { $sort: { declarationsCount: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: Number(limit) },
  ]);

  const total = (
    await Declaration.distinct("flightNumber", match)
  ).filter(Boolean).length;

  return res.status(200).json({
    success: true,
    data: flights.map((f) => ({
      flightNumber: f._id,
      declarationsCount: f.declarationsCount,
      lastDate: f.lastDate,
    })),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNext: page < Math.ceil(total / limit),
    },
  });
};

/**
 * GET /api/flights/:flightNumber
 * Détails d'un vol agrégés depuis les déclarations
 */
export const getFlightByNumber = async (req, res, next) => {
  /* #swagger.tags = ['Flights']
     #swagger.summary = 'Consulter un vol par numéro'
     #swagger.description = 'Récupère les informations d\'un vol (horaires, statut, aéroports) par son numéro normalisé.'
     #swagger.parameters['flightNumber'] = { in: 'path', required: true, type: 'string', example: 'TU720', description: 'Numéro de vol' }
     #swagger.responses[200] = { description: 'Détails du vol trouvés' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Numéro de vol malformé' }
     #swagger.responses[404] = { description: 'FLIGHT_NOT_FOUND : Vol introuvable' }
  */
  const { flightNumber } = req.params;
  const normalized = flightNumber.trim().toUpperCase();

  const decls = await Declaration.find({
    flightNumber: normalized,
    deletedAt: null,
  })
    .sort({ lostAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    data: {
      flightNumber: normalized,
      totalDeclarations: decls.length,
      recentDates: decls.slice(0, 5).map((d) => d.lostAt),
      categories: Array.from(new Set(decls.map((d) => d.item?.category).filter(Boolean))),
    },
  });
};

/**
 * GET /api/flights/:flightNumber/cases
 * Staff / Admin
 */
export const getFlightCases = async (req, res, next) => {
  /* #swagger.tags = ['Flights']
     #swagger.summary = 'Dossiers associés à un vol (Staff / Admin)'
     #swagger.description = 'Consulte les dossiers de restitution rattachés à un vol donné.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['flightNumber'] = { in: 'path', required: true, type: 'string', example: 'TU720', description: 'Numéro de vol' }
     #swagger.responses[200] = { description: 'Dossiers du vol retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff ou admin requis' }
  */
  const { flightNumber } = req.params;
  const normalized = flightNumber.trim().toUpperCase();

  // 1. Trouver les déclarations associées à ce vol
  const decls = await Declaration.find({
    flightNumber: normalized,
    deletedAt: null,
  })
    .select("_id")
    .lean();

  const declIds = decls.map((d) => d._id);

  // 2. Trouver les dossiers correspondants
  const cases = await Case.find()
    .populate({
      path: "foundObjectId",
      select: "item foundLocation status",
    })
    .populate({
      path: "claimId",
      select: "declarationId status",
      match: { declarationId: { $in: declIds } },
    })
    .lean();

  const matchingCases = cases.filter((c) => c.claimId);

  return res.status(200).json({
    success: true,
    data: matchingCases.map((c) => ({
      id: c._id.toString(),
      status: c.status,
      foundObject: c.foundObjectId,
      claimId: c.claimId?._id,
      createdAt: c.createdAt,
    })),
  });
};

/**
 * GET /api/flights/:flightNumber/declarations
 * Staff / Admin (Vue agent)
 */
export const getFlightDeclarations = async (req, res, next) => {
  /* #swagger.tags = ['Flights']
     #swagger.summary = 'Déclarations associées à un vol (Staff / Admin)'
     #swagger.description = 'Liste des objets perdus ou trouvés signalés en lien avec un vol spécifique.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['flightNumber'] = { in: 'path', required: true, type: 'string', example: 'TU720', description: 'Numéro de vol' }
     #swagger.responses[200] = { description: 'Déclarations du vol retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff ou admin requis' }
  */
  const { flightNumber } = req.params;
  const normalized = flightNumber.trim().toUpperCase();
  const page = parseInt(req.query?.page, 10) || 1;
  const limit = Math.min(50, parseInt(req.query?.limit, 10) || 10);
  const skip = (page - 1) * limit;

  const query = {
    flightNumber: normalized,
    deletedAt: null,
  };

  const [total, decls] = await Promise.all([
    Declaration.countDocuments(query),
    Declaration.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const data = decls.map(formatAgentView);
  const totalPages = Math.ceil(total / limit) || 1;

  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

export default {
  searchFlights,
  getFlightByNumber,
  getFlightCases,
  getFlightDeclarations,
};
