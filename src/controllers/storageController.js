import StorageLocation from "../models/StorageLocation.js";
import FoundObject from "../models/FoundObject.js";
import Airport from "../models/Airport.js";
import { AppError } from "../utils/AppError.js";

/**
 * Lister les emplacements de stockage (consignes / bureaux)
 */
export const listStorageLocations = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les emplacements de stockage (Admin)'
     #swagger.description = 'Inventaire des zones de stockage et casiers d\'aéroports.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', description: 'Code ou identifiant aéroport' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['available', 'full', 'maintenance'], description: 'Disponibilité' }
     #swagger.responses[200] = { description: 'Emplacements de stockage retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    airportId,
    type,
    isAvailable,
  } = req.validated?.query || req.query;

  const query = {};
  if (airportId) {
    if (/^[0-9a-fA-F]{24}$/.test(airportId)) {
      query.airportId = airportId;
    } else {
      const airportDoc = await Airport.findOne({ code: airportId.toUpperCase() });
      query.airportId = airportDoc ? airportDoc._id : null;
    }
  }
  if (type) query.type = type;
  if (isAvailable !== undefined) query.isAvailable = isAvailable === true || isAvailable === "true";

  const skip = (Number(page) - 1) * Number(limit);
  const [locations, total] = await Promise.all([
    StorageLocation.find(query)
      .populate("airportId", "name code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    StorageLocation.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: locations,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext,
    },
  });
};

/**
 * Consulter un emplacement de stockage par son ID
 */
export const getStorageLocationById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter un emplacement de stockage (Admin)'
     #swagger.description = 'Détails d\'un casier ou d\'une pièce de consigne et objets actuellement stockés.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'emplacement' }
     #swagger.responses[200] = { description: 'Emplacement trouvé' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'STORAGE_LOCATION_NOT_FOUND : Emplacement introuvable' }
  */
  const { id } = req.params;

  const location = await StorageLocation.findById(id)
    .populate("airportId", "name code")
    .lean();

  if (!location) {
    throw new AppError("STORAGE_LOCATION_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: location,
  });
};

/**
 * Modifier la disponibilité d'un emplacement de stockage
 */
export const updateAvailability = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Modifier la disponibilité d\'un emplacement (Admin)'
     #swagger.description = 'Met à jour le statut de disponibilité d\'un casier de consigne.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'emplacement' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['status'],
             properties: {
               status: { type: 'string', enum: ['available', 'full', 'maintenance'], example: 'maintenance' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Disponibilité mise à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Statut invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'STORAGE_LOCATION_NOT_FOUND : Emplacement introuvable' }
     #swagger.responses[409] = { description: 'STORAGE_LOCATION_NOT_EMPTY : L\'emplacement contient encore des objets' }
  */
  const { id } = req.params;
  const { isAvailable } = req.body;

  const location = await StorageLocation.findById(id);
  if (!location) {
    throw new AppError("STORAGE_LOCATION_NOT_FOUND");
  }

  // Si désactivation demandée, vérifier qu'aucun objet n'y est actuellement stocké
  if (isAvailable === false) {
    const occupied = await FoundObject.findOne({
      "storageLocation.code": location.name,
      status: "stored",
    });

    if (occupied) {
      throw new AppError("STORAGE_LOCATION_NOT_EMPTY");
    }
  }

  location.isAvailable = isAvailable;
  await location.save();

  const updated = await StorageLocation.findById(id)
    .populate("airportId", "name code")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

export default {
  listStorageLocations,
  getStorageLocationById,
  updateAvailability,
};
