import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Match from "../models/Match.js";
import Claim from "../models/Claim.js";
import Case from "../models/Case.js";
import User from "../models/User.js";
import Airport from "../models/Airport.js";
import { AppError } from "../utils/AppError.js";

/**
 * Lister et filtrer les déclarations d'objets perdus (admin / staff)
 */
export const listLostObjects = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les objets perdus (Admin)'
     #swagger.description = 'Recherche et consultation administrative de l\'ensemble des objets déclarés perdus.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', description: 'Statut de l\'objet' }
     #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Catégorie' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', description: 'Code aéroport' }
     #swagger.responses[200] = { description: 'Liste des objets perdus retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    search,
    status,
    airportId,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (status) query.status = status;
  if (airportId) query["location.airportId"] = airportId;

  if (from || to) {
    query.lostAt = {};
    if (from) query.lostAt.$gte = new Date(from);
    if (to) query.lostAt.$lte = new Date(to);
  }

  if (search) {
    query.$or = [
      { "item.category": { $regex: search, $options: "i" } },
      { "item.description": { $regex: search, $options: "i" } },
      { "item.brand": { $regex: search, $options: "i" } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [lostObjects, total] = await Promise.all([
    Declaration.find(query)
      .populate("userId", "fullName email phone")
      .populate("location.airportId", "name code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Declaration.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: lostObjects,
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
 * Consulter une déclaration d'objet perdu par son ID
 */
export const getLostObjectById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter un objet perdu (Admin)'
     #swagger.description = 'Détails complets d\'un objet perdu avec déclarant et historique.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.responses[200] = { description: 'Détails de l\'objet perdu trouvés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Objet introuvable' }
  */
  const { id } = req.params;

  const lostObject = await Declaration.findById(id)
    .populate("userId", "fullName email phone")
    .populate("location.airportId", "name code")
    .lean();

  if (!lostObject) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: lostObject,
  });
};

/**
 * Corriger les informations autorisées d'un objet perdu (modération)
 */
export const updateLostObject = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Modifier un objet perdu (Admin)'
     #swagger.description = 'Modification administrative des informations ou du statut d\'un objet perdu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               status: { type: 'string', enum: ['draft', 'published', 'matched', 'claimed', 'recovered', 'archived'], example: 'matched' },
               adminNotes: { type: 'string', example: 'Objet rattaché au dossier #1024' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Objet perdu mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Objet introuvable' }
  */
  const { id } = req.params;
  const { item, location, lostAt, flightNumber } = req.body;

  const lostObject = await Declaration.findById(id);
  if (!lostObject) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  if (item) {
    if (item.category !== undefined) lostObject.item.category = item.category;
    if (item.description !== undefined)
      lostObject.item.description = item.description;
    if (item.brand !== undefined) lostObject.item.brand = item.brand;
    if (item.colors !== undefined) lostObject.item.colors = item.colors;
    if (item.distinctiveFeatures !== undefined) {
      lostObject.item.distinctiveFeatures = item.distinctiveFeatures;
    }
  }

  if (location) {
    if (location.airportId !== undefined)
      lostObject.location.airportId = location.airportId;
    if (location.terminal !== undefined)
      lostObject.location.terminal = location.terminal;
    if (location.zone !== undefined) lostObject.location.zone = location.zone;
  }

  if (lostAt !== undefined) lostObject.lostAt = new Date(lostAt);
  if (flightNumber !== undefined) lostObject.flightNumber = flightNumber;

  await lostObject.save();

  const updated = await Declaration.findById(id)
    .populate("userId", "fullName email phone")
    .populate("location.airportId", "name code")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

/**
 * Supprimer une déclaration d'objet perdu (vérification des références liées)
 */
export const deleteLostObject = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Supprimer un objet perdu (Admin)'
     #swagger.description = 'Suppression administrative d\'une déclaration d\'objet perdu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.responses[200] = { description: 'Objet supprimé avec succès' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Objet introuvable' }
  */
  const { id } = req.params;

  const lostObject = await Declaration.findById(id);
  if (!lostObject) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // Vérifier si des Matchs sont liés
  const linkedMatch = await Match.findOne({ declarationId: id });
  if (linkedMatch) {
    throw new AppError("OBJECT_HAS_ACTIVE_RELATIONS");
  }

  await Declaration.findByIdAndDelete(id);

  return res.status(200).json({
    success: true,
    message: "Déclaration de perte supprimée avec succès.",
  });
};

/**
 * Lister et filtrer les objets trouvés (admin / staff)
 */
export const listFoundObjects = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les objets trouvés (Admin)'
     #swagger.description = 'Consultation et gestion des objets trouvés enregistrés dans les aéroports.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', description: 'Statut de l\'objet trouvé' }
     #swagger.parameters['category'] = { in: 'query', type: 'string', description: 'Catégorie' }
     #swagger.parameters['airportId'] = { in: 'query', type: 'string', description: 'Code aéroport' }
     #swagger.responses[200] = { description: 'Liste des objets trouvés retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    search,
    status,
    airportId,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (status) query.status = status;
  if (airportId) query["foundLocation.airportId"] = airportId;

  if (from || to) {
    query.foundAt = {};
    if (from) query.foundAt.$gte = new Date(from);
    if (to) query.foundAt.$lte = new Date(to);
  }

  if (search) {
    query.$or = [
      { "item.category": { $regex: search, $options: "i" } },
      { "item.description": { $regex: search, $options: "i" } },
      { "item.brand": { $regex: search, $options: "i" } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [foundObjects, total] = await Promise.all([
    FoundObject.find(query)
      .populate("reportedBy", "fullName email phone")
      .populate("foundLocation.airportId", "name code")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    FoundObject.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: foundObjects,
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
 * Consulter un objet trouvé par son ID
 */
export const getFoundObjectById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter un objet trouvé (Admin)'
     #swagger.description = 'Détails complets d\'un objet trouvé avec son lieu de stockage et son statut.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.responses[200] = { description: 'Détails de l\'objet trouvé' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'OBJECT_NOT_FOUND : Objet trouvé introuvable' }
  */
  const { id } = req.params;

  const foundObject = await FoundObject.findById(id)
    .populate("reportedBy", "fullName email phone")
    .populate("foundLocation.airportId", "name code")
    .lean();

  if (!foundObject) {
    throw new AppError("OBJECT_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: foundObject,
  });
};

/**
 * Enregistrer administrativement un objet trouvé au nom d'un déclarant
 */
export const createFoundObject = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Créer un objet trouvé (Admin)'
     #swagger.description = 'Enregistrement direct d\'un objet trouvé par un agent ou administrateur.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['category', 'description', 'airportId', 'foundLocation'],
             properties: {
               category: { type: 'string', example: 'Électronique' },
               description: { type: 'string', example: 'MacBook Pro 14 pouces gris sidéral dans pochette' },
               brand: { type: 'string', example: 'Apple' },
               colors: { type: 'array', items: { type: 'string' }, example: ['Gris'] },
               airportId: { type: 'string', example: 'TUN' },
               foundLocation: {
                 type: 'object',
                 properties: {
                   terminal: { type: 'string', example: 'Terminal 1' },
                   zone: { type: 'string', example: 'Contrôle Sécurité B' }
                 }
               },
               storageLocationId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Objet trouvé enregistré avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { item, foundLocation, foundAt, storageLocation, reportedBy } =
    req.body;

  let reporterId = req.user.id;
  if (reportedBy) {
    const reporter = await User.findById(reportedBy);
    if (!reporter) {
      throw new AppError("USER_NOT_FOUND");
    }
    reporterId = reportedBy;
  }

  const newFoundObject = await FoundObject.create({
    reportedBy: reporterId,
    item,
    foundLocation,
    foundAt: new Date(foundAt),
    storageLocation: storageLocation || { type: "other", code: "" },
    status: "reported",
  });

  const created = await FoundObject.findById(newFoundObject._id)
    .populate("reportedBy", "fullName email phone")
    .populate("foundLocation.airportId", "name code")
    .lean();

  return res.status(201).json({
    success: true,
    data: created,
  });
};

/**
 * Corriger les informations d'un objet trouvé (modération)
 */
export const updateFoundObject = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Modifier un objet trouvé (Admin)'
     #swagger.description = 'Met à jour la description, le statut ou le lieu de stockage d\'un objet trouvé.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               status: { type: 'string', enum: ['available', 'matched', 'claimed', 'returned', 'disposed'], example: 'available' },
               storageLocationId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d2' },
               adminNotes: { type: 'string', example: 'Transféré au casier C-12' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Objet trouvé mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'OBJECT_NOT_FOUND : Objet introuvable' }
  */
  const { id } = req.params;
  const { item, foundLocation, foundAt, storageLocation } = req.body;

  const foundObject = await FoundObject.findById(id);
  if (!foundObject) {
    throw new AppError("OBJECT_NOT_FOUND");
  }

  if (item) {
    if (item.category !== undefined) foundObject.item.category = item.category;
    if (item.description !== undefined)
      foundObject.item.description = item.description;
    if (item.brand !== undefined) foundObject.item.brand = item.brand;
    if (item.colors !== undefined) foundObject.item.colors = item.colors;
    if (item.distinctiveFeatures !== undefined) {
      foundObject.item.distinctiveFeatures = item.distinctiveFeatures;
    }
  }

  if (foundLocation) {
    if (foundLocation.airportId !== undefined) {
      foundObject.foundLocation.airportId = foundLocation.airportId;
    }
    if (foundLocation.terminal !== undefined) {
      foundObject.foundLocation.terminal = foundLocation.terminal;
    }
    if (foundLocation.zone !== undefined) {
      foundObject.foundLocation.zone = foundLocation.zone;
    }
  }

  if (foundAt !== undefined) foundObject.foundAt = new Date(foundAt);
  if (storageLocation) {
    if (storageLocation.type !== undefined) {
      foundObject.storageLocation.type = storageLocation.type;
    }
    if (storageLocation.code !== undefined) {
      foundObject.storageLocation.code = storageLocation.code;
    }
  }

  await foundObject.save();

  const updated = await FoundObject.findById(id)
    .populate("reportedBy", "fullName email phone")
    .populate("foundLocation.airportId", "name code")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

/**
 * Supprimer un objet trouvé (vérification des références Match, Claim, Case)
 */
export const deleteFoundObject = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Supprimer un objet trouvé (Admin)'
     #swagger.description = 'Suppression d\'un objet trouvé si aucune relation active n\'est en cours.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'objet' }
     #swagger.responses[200] = { description: 'Objet trouvé supprimé' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'OBJECT_NOT_FOUND : Objet introuvable' }
     #swagger.responses[409] = { description: 'OBJECT_HAS_ACTIVE_RELATIONS : Relations actives en cours' }
  */
  const { id } = req.params;

  const foundObject = await FoundObject.findById(id);
  if (!foundObject) {
    throw new AppError("OBJECT_NOT_FOUND");
  }

  // Vérifier Match, Claim, Case liés
  const [linkedMatch, linkedClaim, linkedCase] = await Promise.all([
    Match.findOne({ foundObjectId: id }),
    Claim.findOne({ foundObjectId: id }),
    Case.findOne({ foundObjectId: id }),
  ]);

  if (linkedMatch || linkedClaim || linkedCase) {
    throw new AppError("OBJECT_HAS_ACTIVE_RELATIONS");
  }

  await FoundObject.findByIdAndDelete(id);

  return res.status(200).json({
    success: true,
    message: "Objet trouvé supprimé avec succès.",
  });
};

export default {
  listLostObjects,
  getLostObjectById,
  updateLostObject,
  deleteLostObject,
  listFoundObjects,
  getFoundObjectById,
  createFoundObject,
  updateFoundObject,
  deleteFoundObject,
};
