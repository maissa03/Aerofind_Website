import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Match from "../models/Match.js";
import Case from "../models/Case.js";
import Notification from "../models/Notification.js";
import { AppError } from "../utils/AppError.js";
import {
  formatPublicView,
  formatAgentView,
} from "../services/search/visibility.js";

/**
 * Matrice des transitions d'états autorisées pour les objets perdus (Declaration)
 */
const LOST_STATUS_TRANSITIONS = {
  open: ["matching", "cancelled"],
  matching: ["open", "resolved", "cancelled"],
  resolved: ["closed", "cancelled"],
  closed: [],
  cancelled: [],
};

/**
 * Matrice des transitions d'états autorisées pour les objets trouvés (FoundObject)
 */
const FOUND_STATUS_TRANSITIONS = {
  reported: ["stored", "claimed", "cancelled"],
  stored: ["claimed", "returned", "cancelled"],
  claimed: ["stored", "returned", "cancelled"],
  returned: [],
  cancelled: [],
};

/**
 * Synchronisation métier de la récupération avec les correspondances et dossiers de restitution
 * Exportée pour être réutilisée par le Binôme 3 sans duplication de logique.
 */
export const syncRecoveryWithMatchesAndCases = async ({
  declarationId,
  declarationType,
  actorId,
}) => {
  try {
    if (declarationType === "lost") {
      // 1. Mettre à jour les matches liés
      const matches = await Match.find({
        declarationId,
        status: { $in: ["suggested", "accepted"] },
      });

      await Match.updateMany(
        { declarationId, status: { $in: ["suggested", "accepted"] } },
        { $set: { status: "confirmed" } },
      );

      // 2. Clôturer les Cases associés aux foundObjectIds correspondants
      const foundObjectIds = matches.map((m) => m.foundObjectId);
      if (foundObjectIds.length > 0) {
        await Case.updateMany(
          { foundObjectId: { $in: foundObjectIds }, status: { $ne: "closed" } },
          {
            $set: {
              status: "closed",
              closedAt: new Date(),
              approvedBy: actorId,
            },
          },
        );
      }
    } else if (declarationType === "found") {
      // 1. Mettre à jour les matches liés
      await Match.updateMany(
        {
          foundObjectId: declarationId,
          status: { $in: ["suggested", "accepted"] },
        },
        { $set: { status: "confirmed" } },
      );

      // 2. Clôturer le Case associé si existant
      await Case.updateMany(
        { foundObjectId: declarationId, status: { $ne: "closed" } },
        {
          $set: { status: "closed", closedAt: new Date(), approvedBy: actorId },
        },
      );
    }
  } catch (err) {
    console.error(
      "[syncRecoveryWithMatchesAndCases] Erreur synchronisation :",
      err.message,
    );
  }
};

/**
 * Créer une déclaration d'objet perdu (Declaration) ou trouvé (FoundObject)
 * POST /api/declarations
 */
export const createDeclaration = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Créer une déclaration (objet perdu ou trouvé)'
     #swagger.description = 'Enregistrement d\'une nouvelle déclaration d\'objet perdu (voyageur) ou trouvé (agent/voyageur).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['type', 'item'],
             properties: {
               type: { type: 'string', enum: ['lost', 'found'], example: 'lost' },
               item: {
                 type: 'object',
                 required: ['category', 'description'],
                 properties: {
                   category: { type: 'string', example: 'Bagages & Sacs' },
                   description: { type: 'string', example: 'Valise noire rigide avec étiquette rouge' },
                   brand: { type: 'string', example: 'Samsonite' },
                   colors: { type: 'array', items: { type: 'string' }, example: ['Noir', 'Rouge'] },
                   distinctiveFeatures: { type: 'array', items: { type: 'string' }, example: ['Autocollant Tunisair', 'Poignée rayée'] }
                 }
               },
               location: {
                 type: 'object',
                 properties: {
                   airportId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
                   terminal: { type: 'string', example: 'Terminal 1' },
                   zone: { type: 'string', example: 'Zone Départ - Porte 14' }
                 }
               },
               flightNumber: { type: 'string', example: 'TU720' },
               lostAt: { type: 'string', format: 'date-time', example: '2026-11-20T10:30:00.000Z' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Déclaration créée avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides ou non conformes' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const body = req.validated.body;
  const user = req.user;

  let createdItem;
  let type = body.type;

  if (type === "lost") {
    createdItem = await Declaration.create({
      userId: user.id,
      type: "lost",
      item: body.item,
      location: body.location || {},
      flightNumber: body.flightNumber || "",
      lostAt: body.lostAt,
      status: "open",
    });
  } else {
    // type === "found"
    createdItem = await FoundObject.create({
      reportedBy: user.id,
      item: body.item,
      foundLocation: body.foundLocation || {},
      foundAt: body.foundAt,
      storageLocation: body.storageLocation || { type: "other", code: "" },
      status: "reported",
    });
  }

  // NOTE BINÔME 2 : Emplacement réservé pour l'indexation vectorielle / dHash des images
  // indexDeclarationImages(createdItem._id).catch(err => console.error(err));

  return res.status(201).json({
    success: true,
    data: {
      ...createdItem.toObject(),
      type,
    },
  });
};

/**
 * Consulter les détails d'une déclaration par son ID (lost ou found)
 * GET /api/declarations/:id
 */
export const getDeclarationById = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Consulter les détails d\'une déclaration'
     #swagger.description = 'Récupère les informations complètes d\'une déclaration par son identifiant.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Détails de la déclaration retournés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Accès non autorisé à cette déclaration' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const item = req.declaration;
  const type = req.declarationType;

  // Si supprimé et non-staff/non-admin -> non trouvé
  if (
    item.deletedAt &&
    req.user.role !== "admin" &&
    req.user.role !== "staff"
  ) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  const isOwner =
    (type === "lost" && item.userId?.toString() === req.user.id) ||
    (type === "found" && item.reportedBy?.toString() === req.user.id);

  const isStaffOrAdmin = req.user.role === "admin" || req.user.role === "staff";

  // Le propriétaire ou le staff/admin a accès à la vue complète
  if (isOwner || isStaffOrAdmin) {
    return res.status(200).json({
      success: true,
      data: {
        ...item.toObject(),
        type,
      },
    });
  }

  // Un autre voyageur reçoit la vue publique sans distinctiveFeatures ni données personnelles
  const publicView = formatPublicView(item);
  return res.status(200).json({
    success: true,
    data: publicView,
  });
};

/**
 * Modifier les champs autorisés d'une déclaration
 * PATCH /api/declarations/:id
 */
export const updateDeclaration = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Mettre à jour une déclaration'
     #swagger.description = 'Modifie les champs éligibles (description, marque, localisation, vol) tant que le statut le permet.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               item: {
                 type: 'object',
                 properties: {
                   category: { type: 'string', example: 'Bagages & Sacs' },
                   description: { type: 'string', example: 'Valise noire rigide 4 roues avec ruban bleu' },
                   brand: { type: 'string', example: 'Samsonite' },
                   colors: { type: 'array', items: { type: 'string' }, example: ['Noir', 'Bleu'] },
                   distinctiveFeatures: { type: 'array', items: { type: 'string' }, example: ['Ruban bleu sur poignée'] }
                 }
               },
               flightNumber: { type: 'string', example: 'TU720' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Déclaration mise à jour avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Accès refusé' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
     #swagger.responses[422] = { description: 'DECLARATION_NOT_MODIFIABLE : Statut non modifiable' }
  */
  const item = req.declaration;
  const type = req.declarationType;
  const body = req.validated.body;

  const isOwner =
    (type === "lost" && item.userId?.toString() === req.user.id) ||
    (type === "found" && item.reportedBy?.toString() === req.user.id);

  const isStaffOrAdmin = req.user.role === "admin" || req.user.role === "staff";

  if (!isOwner && !isStaffOrAdmin) {
    throw new AppError("FORBIDDEN");
  }

  // Déclaration non modifiable si supprimée ou dans un état final
  if (
    item.deletedAt ||
    ["closed", "cancelled", "returned"].includes(item.status)
  ) {
    throw new AppError("DECLARATION_NOT_MODIFIABLE");
  }

  // Mise à jour sécurisée des champs item
  if (body.item) {
    if (body.item.description !== undefined)
      item.item.description = body.item.description;
    if (body.item.brand !== undefined) item.item.brand = body.item.brand;
    if (body.item.colors !== undefined) item.item.colors = body.item.colors;
    if (body.item.distinctiveFeatures !== undefined) {
      item.item.distinctiveFeatures = body.item.distinctiveFeatures;
    }
  }

  // Mise à jour des champs spécifiques selon le type
  if (type === "lost") {
    if (body.location) {
      item.location = { ...item.location.toObject(), ...body.location };
    }
    if (body.flightNumber !== undefined) item.flightNumber = body.flightNumber;
    if (body.lostAt !== undefined) item.lostAt = body.lostAt;
  } else {
    // type === "found"
    if (body.foundLocation) {
      item.foundLocation = {
        ...item.foundLocation.toObject(),
        ...body.foundLocation,
      };
    }
    if (body.foundAt !== undefined) item.foundAt = body.foundAt;
    if (body.storageLocation && isStaffOrAdmin) {
      item.storageLocation = {
        ...item.storageLocation.toObject(),
        ...body.storageLocation,
      };
    }
  }

  await item.save();

  return res.status(200).json({
    success: true,
    message: "Déclaration mise à jour.",
    data: {
      ...item.toObject(),
      type,
    },
  });
};

/**
 * Suppression logique d'une déclaration
 * DELETE /api/declarations/:id
 */
export const deleteDeclaration = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Suppression logique d\'une déclaration'
     #swagger.description = 'Clôture ou supprime logiquement une déclaration si son cycle de vie le permet.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Déclaration supprimée ou fermée' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Action non autorisée' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const item = req.declaration;
  const type = req.declarationType;

  const isOwner =
    (type === "lost" && item.userId?.toString() === req.user.id) ||
    (type === "found" && item.reportedBy?.toString() === req.user.id);

  const isStaffOrAdmin = req.user.role === "admin" || req.user.role === "staff";

  if (!isOwner && !isStaffOrAdmin) {
    throw new AppError("FORBIDDEN");
  }

  // Suppression logique et masquage
  item.status = "cancelled";
  item.deletedAt = new Date();
  item.isHidden = true;
  await item.save();

  return res.status(200).json({
    success: true,
    message: "Déclaration supprimée.",
  });
};

/**
 * Mes déclarations (objets perdus et trouvés déclarés par l'utilisateur connecté)
 * GET /api/users/me/declarations
 */
export const getMyDeclarations = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Lister mes déclarations'
     #swagger.description = 'Liste paginée des déclarations créées par l\'utilisateur connecté avec filtres de statut et type.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre d\'éléments par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['draft', 'published', 'matched', 'claimed', 'recovered', 'archived'], description: 'Statut de la déclaration' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['lost', 'found'], description: 'Type de déclaration' }
     #swagger.responses[200] = { description: 'Liste des déclarations personnelles' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const { type = "all", status, page = 1, limit = 10 } = req.validated.query;
  const skip = (page - 1) * limit;

  const items = [];

  // Récupérer les déclarations perdues
  if (type === "all" || type === "lost") {
    const query = { userId: req.user.id, deletedAt: null };
    if (status) query.status = status;

    const lostList = await Declaration.find(query).lean();
    for (const doc of lostList) {
      items.push({
        ...doc,
        type: "lost",
      });
    }
  }

  // Récupérer les objets trouvés signalés
  if (type === "all" || type === "found") {
    const query = { reportedBy: req.user.id, deletedAt: null };
    if (status) query.status = status;

    const foundList = await FoundObject.find(query).lean();
    for (const doc of foundList) {
      items.push({
        ...doc,
        type: "found",
      });
    }
  }

  // Tri antichronologique
  items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const total = items.length;
  const paginatedItems = items.slice(skip, skip + limit);

  return res.status(200).json({
    success: true,
    data: paginatedItems,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNext: skip + limit < total,
    },
  });
};

/**
 * Transition de statut contrôlée
 * PATCH /api/declarations/:id/status
 */
export const updateDeclarationStatus = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Transition de statut contrôlée'
     #swagger.description = 'Fait progresser le statut d\'une déclaration selon l\'automate des états métier.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['status'],
             properties: {
               status: { type: 'string', enum: ['draft', 'published', 'matched', 'claimed', 'recovered', 'archived'], example: 'published' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Statut mis à jour avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Statut invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Action non autorisée' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
     #swagger.responses[422] = { description: 'DECLARATION_INVALID_TRANSITION : Transition de statut interdite' }
  */
  const item = req.declaration;
  const type = req.declarationType;
  const { status: newStatus } = req.validated.body;

  const isOwner =
    (type === "lost" && item.userId?.toString() === req.user.id) ||
    (type === "found" && item.reportedBy?.toString() === req.user.id);

  const isStaffOrAdmin = req.user.role === "admin" || req.user.role === "staff";

  // Seul le propriétaire ou le staff/admin peut demander un changement de statut
  if (!isOwner && !isStaffOrAdmin) {
    throw new AppError("FORBIDDEN");
  }

  // 1. Vérification de la transition d'état autorisée (422 DECLARATION_INVALID_TRANSITION)
  const currentStatus = item.status;
  const allowedTransitions =
    type === "lost"
      ? LOST_STATUS_TRANSITIONS[currentStatus] || []
      : FOUND_STATUS_TRANSITIONS[currentStatus] || [];

  if (!allowedTransitions.includes(newStatus)) {
    throw new AppError("DECLARATION_INVALID_TRANSITION");
  }

  // 2. Un voyageur propriétaire ne peut qu'annuler sa déclaration (les autres transitions requièrent staff/admin)
  if (isOwner && !isStaffOrAdmin && newStatus !== "cancelled") {
    throw new AppError("FORBIDDEN");
  }

  item.status = newStatus;
  await item.save();

  return res.status(200).json({
    success: true,
    message: "Statut mis à jour.",
    data: {
      id: item._id.toString(),
      type,
      status: item.status,
    },
  });
};

/**
 * Confirmer la récupération / restitution d'un objet
 * POST /api/declarations/:id/recover
 */
export const recoverDeclaration = async (req, res) => {
  /* #swagger.tags = ['Declarations']
     #swagger.summary = 'Confirmer la restitution de l\'objet'
     #swagger.description = 'Finalise le cycle de vie : marque l\'objet comme restitué et synchronise les dossiers associés.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Restitution confirmée avec succès' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Accès refusé' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
     #swagger.responses[422] = { description: 'DECLARATION_INVALID_TRANSITION : Restitution impossible dans cet état' }
  */
  const item = req.declaration;
  const type = req.declarationType;

  const isOwner =
    (type === "lost" && item.userId?.toString() === req.user.id) ||
    (type === "found" && item.reportedBy?.toString() === req.user.id);

  const isStaffOrAdmin = req.user.role === "admin" || req.user.role === "staff";

  if (!isOwner && !isStaffOrAdmin) {
    throw new AppError("FORBIDDEN");
  }

  // Ne peut pas être récupéré si déjà résolu, retourné ou annulé
  if (["resolved", "closed", "returned", "cancelled"].includes(item.status)) {
    throw new AppError("DECLARATION_INVALID_TRANSITION");
  }

  // Mise à jour de l'état selon le type
  if (type === "lost") {
    item.status = "resolved";
  } else {
    // found
    item.status = "returned";
  }

  await item.save();

  // Synchronisation avec les matches et cases liés
  await syncRecoveryWithMatchesAndCases({
    declarationId: item._id,
    declarationType: type,
    actorId: req.user.id,
  });

  return res.status(200).json({
    success: true,
    message: "Récupération confirmée avec succès.",
    data: {
      id: item._id.toString(),
      type,
      status: item.status,
      recoveredAt: new Date(),
    },
  });
};
