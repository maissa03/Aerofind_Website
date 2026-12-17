import Airport from "../models/Airport.js";
import Zone from "../models/Zone.js";
import StorageLocation from "../models/StorageLocation.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import { AppError } from "../utils/AppError.js";
import { resolveAirport } from "../services/search/searchService.js";
import { formatPublicView, formatAgentView } from "../services/search/visibility.js";

/**
 * GET /api/airports
 * Public, Cache-Control public max-age=300
 */
export const getAirports = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Lister les aéroports'
     #swagger.description = 'Recherche et liste paginée des aéroports configurés sur la plateforme.'
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre d\'éléments par page' }
     #swagger.parameters['country'] = { in: 'query', type: 'string', description: 'Code pays ou nom (ex. Tunisie)' }
     #swagger.parameters['city'] = { in: 'query', type: 'string', description: 'Nom de la ville (ex. Tunis)' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['active', 'inactive'], default: 'active', description: 'Statut de l\'aéroport' }
     #swagger.parameters['q'] = { in: 'query', type: 'string', description: 'Recherche par nom ou code IATA' }
     #swagger.responses[200] = { description: 'Liste des aéroports retournée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Paramètres query invalides' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const { search, country, page = 1, limit = 10 } = req.validated?.query || req.query || {};
  const query = { isActive: true };

  if (search) {
    const regex = new RegExp(search.trim(), "i");
    query.$or = [{ name: regex }, { code: regex }, { city: regex }];
  }

  if (country) {
    query.country = new RegExp(`^${country.trim()}$`, "i");
  }

  const skip = (page - 1) * limit;
  const [total, airports] = await Promise.all([
    Airport.countDocuments(query),
    Airport.find(query).skip(skip).limit(limit).lean(),
  ]);

  const data = airports.map((a) => ({
    id: a.code,
    _id: a._id,
    name: a.name,
    code: a.code,
    city: a.city,
    country: a.country,
    timezone: a.timezone,
    terminals: a.terminals,
    zones: a.zones,
  }));

  const totalPages = Math.ceil(total / limit) || 1;

  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

/**
 * GET /api/airports/:airportId
 * Public, Cache-Control public max-age=300
 */
export const getAirportById = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Consulter un aéroport'
     #swagger.description = 'Récupère les détails d\'un aéroport par son identifiant ou son code IATA.'
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.responses[200] = { description: 'Détails de l\'aéroport récupérés' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: {
      id: airport.code,
      _id: airport._id,
      name: airport.name,
      code: airport.code,
      city: airport.city,
      country: airport.country,
      timezone: airport.timezone,
      terminals: airport.terminals,
      zones: airport.zones,
    },
  });
};

/**
 * POST /api/airports
 * Admin
 */
export const createAirport = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Créer un aéroport (Admin)'
     #swagger.description = 'Ajoute un nouvel aéroport avec ses coordonnées et terminaux.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['code', 'name', 'city', 'country', 'coordinates'],
             properties: {
               code: { type: 'string', example: 'TUN' },
               name: { type: 'string', example: 'Aéroport International de Tunis-Carthage' },
               city: { type: 'string', example: 'Tunis' },
               country: { type: 'string', example: 'Tunisie' },
               timezone: { type: 'string', example: 'Africa/Tunis' },
               coordinates: {
                 type: 'object',
                 required: ['latitude', 'longitude'],
                 properties: {
                   latitude: { type: 'number', example: 36.8510 },
                   longitude: { type: 'number', example: 10.2272 }
                 }
               },
               terminals: { type: 'array', items: { type: 'string' }, example: ['Terminal 1', 'Terminal 2'] }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Aéroport créé avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[409] = { description: 'AIRPORT_ALREADY_EXISTS : Code IATA déjà utilisé' }
  */
  const body = req.validated?.body || req.body;

  const existing = await Airport.findOne({ code: body.code.toUpperCase() });
  if (existing) {
    throw new AppError("DUPLICATE_RESOURCE");
  }

  const airport = await Airport.create({
    ...body,
    code: body.code.toUpperCase(),
  });

  return res.status(201).json({
    success: true,
    data: {
      id: airport.code,
      _id: airport._id,
      name: airport.name,
      code: airport.code,
      city: airport.city,
      country: airport.country,
      timezone: airport.timezone,
      terminals: airport.terminals,
      zones: airport.zones,
    },
  });
};

/**
 * PATCH /api/airports/:airportId
 * Admin
 */
export const updateAirport = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Modifier un aéroport (Admin)'
     #swagger.description = 'Met à jour les informations, terminaux ou statut d\'un aéroport.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               name: { type: 'string', example: 'Tunis-Carthage International Airport' },
               status: { type: 'string', enum: ['active', 'inactive'], example: 'active' },
               terminals: { type: 'array', items: { type: 'string' }, example: ['Terminal 1', 'Terminal 2', 'Terminal VIP'] }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Aéroport mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const updates = req.validated?.body || req.body;
  const updated = await Airport.findByIdAndUpdate(airport._id, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  return res.status(200).json({
    success: true,
    data: {
      id: updated.code,
      _id: updated._id,
      name: updated.name,
      code: updated.code,
      city: updated.city,
      country: updated.country,
      timezone: updated.timezone,
      terminals: updated.terminals,
      zones: updated.zones,
    },
  });
};

/**
 * DELETE /api/airports/:airportId
 * Admin - Soft delete isActive: false, 204
 */
export const deleteAirport = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Supprimer ou désactiver un aéroport (Admin)'
     #swagger.description = 'Suppression ou désactivation logique d\'un aéroport existant.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.responses[200] = { description: 'Aéroport supprimé ou désactivé' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  airport.isActive = false;
  await Airport.findByIdAndUpdate(airport._id, { isActive: false });

  return res.status(204).send();
};

/**
 * GET /api/airports/:airportId/map
 * Public - GeoJSON FeatureCollection
 */
export const getAirportMap = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Carte et topologie d\'un aéroport'
     #swagger.description = 'Fournit les coordonnées cartographiques, terminaux et zones d\'un aéroport.'
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.responses[200] = { description: 'Carte de l\'aéroport récupérée' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const zones = await Zone.find({ airportId: airport._id, isActive: true }).lean();

  const features = zones.map((z) => ({
    type: "Feature",
    geometry: z.location || { type: "Point", coordinates: [0, 0] },
    properties: {
      id: z._id.toString(),
      name: z.name,
      code: z.code,
      type: z.type,
      airportId: airport.code,
    },
  }));

  return res.status(200).json({
    success: true,
    data: {
      type: "FeatureCollection",
      features,
    },
  });
};

/**
 * GET /api/airports/:airportId/storage-locations
 * Public
 */
export const getAirportStorageLocations = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Emplacements de stockage d\'un aéroport'
     #swagger.description = 'Liste les zones et casiers de consigne disponibles pour cet aéroport.'
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.responses[200] = { description: 'Emplacements de stockage retournés' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const storageLocations = await StorageLocation.find({
    airportId: airport._id,
    isAvailable: true,
  }).lean();

  return res.status(200).json({
    success: true,
    data: storageLocations.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      type: s.type,
      capacity: s.capacity,
      isAvailable: s.isAvailable,
    })),
  });
};

/**
 * GET /api/airports/:airportId/zones
 * Public, Cache-Control public max-age=300
 */
export const getAirportZones = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Lister les zones d\'un aéroport'
     #swagger.description = 'Consulte les zones intérieures/extérieures configurées pour un aéroport.'
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['terminal'] = { in: 'query', type: 'string', description: 'Filtrer par terminal (ex. Terminal 1)' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', description: 'Type de zone (ex. check-in, security, boarding, baggage_claim)' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['active', 'inactive'], default: 'active', description: 'Statut de la zone' }
     #swagger.responses[200] = { description: 'Zones de l\'aéroport récupérées' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { type, parentZoneId, page = 1, limit = 10 } = req.validated?.query || req.query || {};
  const query = { airportId: airport._id, isActive: true };

  if (type) query.type = type;
  if (parentZoneId) query.parentZoneId = parentZoneId;

  const skip = (page - 1) * limit;
  const [total, zones] = await Promise.all([
    Zone.countDocuments(query),
    Zone.find(query).skip(skip).limit(limit).lean(),
  ]);

  const data = zones.map((z) => ({
    id: z._id.toString(),
    _id: z._id,
    name: z.name,
    code: z.code,
    type: z.type,
    parentZoneId: z.parentZoneId,
    location: z.location,
  }));

  const totalPages = Math.ceil(total / limit) || 1;

  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

/**
 * GET /api/airports/:airportId/zones/:zoneId
 * Public
 */
export const getZoneById = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Consulter une zone spécifique'
     #swagger.description = 'Récupère les détails précis d\'une zone aéroportuaire.'
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['zoneId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la zone' }
     #swagger.responses[200] = { description: 'Détails de la zone retournés' }
     #swagger.responses[404] = { description: 'ZONE_NOT_FOUND : Zone introuvable' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { zoneId } = req.params;
  let zone = null;
  if (/^[0-9a-fA-F]{24}$/.test(zoneId)) {
    zone = await Zone.findOne({ _id: zoneId, airportId: airport._id, isActive: true }).lean();
  }
  if (!zone) {
    zone = await Zone.findOne({ code: zoneId.toUpperCase(), airportId: airport._id, isActive: true }).lean();
  }

  if (!zone) {
    throw new AppError("ZONE_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: {
      id: zone._id.toString(),
      _id: zone._id,
      name: zone.name,
      code: zone.code,
      type: zone.type,
      parentZoneId: zone.parentZoneId,
      location: zone.location,
    },
  });
};

/**
 * POST /api/airports/:airportId/zones
 * Admin
 */
export const createZone = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Créer une zone aéroportuaire (Admin)'
     #swagger.description = 'Ajoute une nouvelle zone opérationnelle rattachée à un aéroport.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['name', 'terminal', 'type'],
             properties: {
               name: { type: 'string', example: 'Porte d\'embarquement 14' },
               terminal: { type: 'string', example: 'Terminal 1' },
               type: { type: 'string', enum: ['check-in', 'security', 'boarding', 'baggage_claim', 'customs', 'lounge', 'public', 'other'], example: 'boarding' },
               floor: { type: 'string', example: '1' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Zone créée avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const body = req.validated?.body || req.body;
  const existing = await Zone.findOne({ airportId: airport._id, code: body.code.toUpperCase() });
  if (existing) {
    throw new AppError("DUPLICATE_RESOURCE");
  }

  const zone = await Zone.create({
    ...body,
    airportId: airport._id,
    code: body.code.toUpperCase(),
  });

  return res.status(201).json({
    success: true,
    data: {
      id: zone._id.toString(),
      _id: zone._id,
      name: zone.name,
      code: zone.code,
      type: zone.type,
      parentZoneId: zone.parentZoneId,
      location: zone.location,
    },
  });
};

/**
 * PATCH /api/airports/:airportId/zones/:zoneId
 * Admin
 */
export const updateZone = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Modifier une zone aéroportuaire (Admin)'
     #swagger.description = 'Met à jour les informations d\'une zone (nom, type, statut).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['zoneId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la zone' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               name: { type: 'string', example: 'Porte d\'embarquement 14-B' },
               status: { type: 'string', enum: ['active', 'inactive'], example: 'active' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Zone mise à jour avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'ZONE_NOT_FOUND : Zone introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { zoneId } = req.params;
  const updates = req.validated?.body || req.body;

  const query = /^[0-9a-fA-F]{24}$/.test(zoneId)
    ? { _id: zoneId, airportId: airport._id }
    : { code: zoneId.toUpperCase(), airportId: airport._id };

  const updated = await Zone.findOneAndUpdate(query, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  if (!updated) {
    throw new AppError("ZONE_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: {
      id: updated._id.toString(),
      _id: updated._id,
      name: updated.name,
      code: updated.code,
      type: updated.type,
      parentZoneId: updated.parentZoneId,
      location: updated.location,
    },
  });
};

/**
 * DELETE /api/airports/:airportId/zones/:zoneId
 * Admin - Si déclarations ouvertes -> 409 ZONE_HAS_OPEN_DECLARATIONS, sinon isActive: false (204)
 */
export const deleteZone = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Supprimer une zone (Admin)'
     #swagger.description = 'Supprime ou désactive une zone si aucune déclaration active n\'y est liée.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['zoneId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la zone' }
     #swagger.responses[200] = { description: 'Zone supprimée ou désactivée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'ZONE_NOT_FOUND : Zone introuvable' }
     #swagger.responses[409] = { description: 'ZONE_HAS_OPEN_DECLARATIONS : Déclarations actives dans cette zone' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { zoneId } = req.params;
  const query = /^[0-9a-fA-F]{24}$/.test(zoneId)
    ? { _id: zoneId, airportId: airport._id }
    : { code: zoneId.toUpperCase(), airportId: airport._id };

  const zone = await Zone.findOne(query);
  if (!zone) {
    throw new AppError("ZONE_NOT_FOUND");
  }

  // Vérifier si des déclarations ouvertes y sont rattachées
  const openDeclsCount = await Declaration.countDocuments({
    "location.airportId": airport._id,
    "location.zone": { $in: [zone.name, zone.code] },
    status: "open",
    deletedAt: null,
  });

  if (openDeclsCount > 0) {
    throw new AppError("ZONE_HAS_OPEN_DECLARATIONS");
  }

  zone.isActive = false;
  await zone.save();

  return res.status(204).send();
};

/**
 * GET /api/airports/:airportId/zones/:zoneId/declarations
 * Authenticate (vue voyageur ou staff)
 */
export const getZoneDeclarations = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Déclarations dans une zone'
     #swagger.description = 'Consulte les objets perdus ou trouvés signalés dans une zone aéroportuaire donnée.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['zoneId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la zone' }
     #swagger.responses[200] = { description: 'Déclarations de la zone récupérées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'ZONE_NOT_FOUND : Zone introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { zoneId } = req.params;
  const zoneQuery = /^[0-9a-fA-F]{24}$/.test(zoneId)
    ? { _id: zoneId, airportId: airport._id }
    : { code: zoneId.toUpperCase(), airportId: airport._id };

  const zone = await Zone.findOne(zoneQuery);
  if (!zone) {
    throw new AppError("ZONE_NOT_FOUND");
  }

  const isStaffOrAdmin = req.user?.role === "staff" || req.user?.role === "admin";
  const page = parseInt(req.query?.page, 10) || 1;
  const limit = Math.min(50, parseInt(req.query?.limit, 10) || 10);
  const skip = (page - 1) * limit;

  const declQuery = {
    "location.airportId": airport._id,
    "location.zone": { $in: [zone.name, zone.code] },
    deletedAt: null,
    ...(isStaffOrAdmin ? {} : { status: "open", isHidden: { $ne: true } }),
  };

  const [total, decls] = await Promise.all([
    Declaration.countDocuments(declQuery),
    Declaration.find(declQuery).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  const formatted = decls.map((d) =>
    isStaffOrAdmin ? formatAgentView(d) : formatPublicView(d)
  );

  const totalPages = Math.ceil(total / limit) || 1;

  return res.status(200).json({
    success: true,
    data: formatted,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

/**
 * GET /api/airports/:airportId/activity
 * Staff / Admin
 */
export const getAirportActivity = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Activité récente d\'un aéroport (Staff / Admin)'
     #swagger.description = 'Fournit les flux récents de déclarations et restitutions dans un aéroport.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['airportId'] = { in: 'path', required: true, type: 'string', example: 'TUN', description: 'Code IATA ou ID aéroport' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 20, description: 'Nombre d\'événements récents' }
     #swagger.responses[200] = { description: 'Activité de l\'aéroport récupérée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff ou admin requis' }
     #swagger.responses[404] = { description: 'AIRPORT_NOT_FOUND : Aéroport introuvable' }
  */
  const airport = await resolveAirport(req.params.airportId);
  if (!airport || !airport.isActive) {
    throw new AppError("AIRPORT_NOT_FOUND");
  }

  const { from, to, groupBy = "zone" } = req.validated?.query || req.query || {};

  const matchFilter = {
    "location.airportId": airport._id,
    deletedAt: null,
  };

  if (from || to) {
    matchFilter.createdAt = {};
    if (from) matchFilter.createdAt.$gte = new Date(from);
    if (to) matchFilter.createdAt.$lte = new Date(to);
  }

  const groupField = groupBy === "type" ? "$item.category" : "$location.zone";

  const activity = await Declaration.aggregate([
    { $match: matchFilter },
    {
      $group: {
        _id: groupField,
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
  ]);

  return res.status(200).json({
    success: true,
    data: activity.map((a) => ({
      group: a._id || "Inconnu",
      count: a.count,
    })),
  });
};

/**
 * GET /api/locations/search
 * Public
 */
export const searchLocations = async (req, res, next) => {
  /* #swagger.tags = ['Airports & Geo']
     #swagger.summary = 'Recherche géographique de lieux'
     #swagger.description = 'Auto-complétion et recherche de terminaux et zones aéroportuaires.'
     #swagger.parameters['q'] = { in: 'query', required: true, type: 'string', example: 'Porte 14', description: 'Mots-clés de recherche de lieu' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', example: 'TUN', description: 'Code ou identifiant de l\'aéroport' }
     #swagger.responses[200] = { description: 'Résultats de recherche géographique retournés' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Requête invalide' }
  */
  res.setHeader("Cache-Control", "public, max-age=300");

  const { q, airportId, limit = 10 } = req.validated?.query || req.query || {};
  const regex = new RegExp(q.trim(), "i");

  let airportDoc = null;
  if (airportId) {
    airportDoc = await resolveAirport(airportId);
  }

  const zoneQuery = {
    isActive: true,
    $or: [{ name: regex }, { code: regex }],
    ...(airportDoc ? { airportId: airportDoc._id } : {}),
  };

  const storageQuery = {
    isAvailable: true,
    name: regex,
    ...(airportDoc ? { airportId: airportDoc._id } : {}),
  };

  const [zones, storages] = await Promise.all([
    Zone.find(zoneQuery).limit(limit).lean(),
    StorageLocation.find(storageQuery).limit(limit).lean(),
  ]);

  const results = [
    ...zones.map((z) => ({
      id: z._id.toString(),
      name: z.name,
      code: z.code,
      type: `ZONE_${z.type}`,
      airportId: z.airportId,
    })),
    ...storages.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      type: `STORAGE_${s.type.toUpperCase()}`,
      airportId: s.airportId,
    })),
  ].slice(0, limit);

  return res.status(200).json({
    success: true,
    data: results,
  });
};

export default {
  getAirports,
  getAirportById,
  createAirport,
  updateAirport,
  deleteAirport,
  getAirportMap,
  getAirportStorageLocations,
  getAirportZones,
  getZoneById,
  createZone,
  updateZone,
  deleteZone,
  getZoneDeclarations,
  getAirportActivity,
  searchLocations,
};
