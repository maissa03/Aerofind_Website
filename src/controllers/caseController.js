import Case from "../models/Case.js";
import FoundObject from "../models/FoundObject.js";
import Claim from "../models/Claim.js";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";

/**
 * Matrice stricte des transitions autorisées pour un dossier de restitution
 */
const ALLOWED_CASE_TRANSITIONS = {
  open: ["approved", "cancelled"],
  approved: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["closed", "cancelled"],
  closed: [],
  cancelled: [],
};

/**
 * Lister et filtrer les dossiers de restitution (admin / staff)
 * Ne divulgue JAMAIS le pickup.qrTokenHash
 */
export const listCases = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les dossiers de restitution (Admin)'
     #swagger.description = 'Consultation et suivi de tous les dossiers de restitution créés suite à des correspondances.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['opened', 'verified', 'scheduled', 'delivered', 'closed'], description: 'Statut du dossier' }
     #swagger.parameters['caseNumber'] = { in: 'query', type: 'string', description: 'Numéro de dossier' }
     #swagger.responses[200] = { description: 'Liste des dossiers retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    status,
    from,
    to,
    airportId,
  } = req.validated?.query || req.query;

  const query = {};
  if (status) query.status = status;

  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  // Filtrage optionnel par aéroport (via les objets trouvés liés)
  if (airportId) {
    const matchingFoundObjects = await FoundObject.find({
      "foundLocation.airportId": airportId,
    }).distinct("_id");
    query.foundObjectId = { $in: matchingFoundObjects };
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [cases, total] = await Promise.all([
    Case.find(query)
      .select("-pickup.qrTokenHash")
      .populate("foundObjectId")
      .populate("claimId")
      .populate("approvedBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Case.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: cases,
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
 * Consulter un dossier de restitution par son ID (sans pickup.qrTokenHash)
 */
export const getCaseById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter un dossier de restitution (Admin)'
     #swagger.description = 'Détails du dossier, objets liés, étapes de vérification et livraisons associées.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID du dossier' }
     #swagger.responses[200] = { description: 'Dossier de restitution trouvé' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'CASE_NOT_FOUND : Dossier introuvable' }
  */
  const { id } = req.params;

  const caseItem = await Case.findById(id)
    .select("-pickup.qrTokenHash")
    .populate("foundObjectId")
    .populate("claimId")
    .populate("approvedBy", "fullName email")
    .lean();

  if (!caseItem) {
    throw new AppError("CASE_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: caseItem,
  });
};

/**
 * Mettre à jour le statut d'un dossier de restitution
 */
export const updateCaseStatus = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Changer le statut d\'un dossier de restitution (Admin)'
     #swagger.description = 'Fait progresser le dossier vers les étapes vérifié, planifié, livré ou clôturé.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID du dossier' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['status'],
             properties: {
               status: { type: 'string', enum: ['opened', 'verified', 'scheduled', 'delivered', 'closed'], example: 'verified' },
               resolutionNotes: { type: 'string', example: 'Identité du passager validée avec passeport' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Statut du dossier mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Statut invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'CASE_NOT_FOUND : Dossier introuvable' }
     #swagger.responses[422] = { description: 'CASE_INVALID_TRANSITION : Transition de statut interdite' }
  */
  const { id } = req.params;
  const { status } = req.body;

  const caseItem = await Case.findById(id);
  if (!caseItem) {
    throw new AppError("CASE_NOT_FOUND");
  }

  const currentStatus = caseItem.status || "open";
  const allowed = ALLOWED_CASE_TRANSITIONS[currentStatus] || [];

  if (!allowed.includes(status)) {
    throw new AppError("CASE_INVALID_TRANSITION");
  }

  caseItem.status = status;

  if (status === "approved") {
    caseItem.approvedBy = req.user.id;
  }

  if (status === "closed") {
    caseItem.closedAt = new Date();
    // Clôture synchrone de l'objet trouvé si applicable
    if (caseItem.foundObjectId) {
      await FoundObject.findByIdAndUpdate(caseItem.foundObjectId, {
        status: "returned",
      });
    }
  }

  await caseItem.save();

  const updated = await Case.findById(id)
    .select("-pickup.qrTokenHash")
    .populate("foundObjectId")
    .populate("claimId")
    .populate("approvedBy", "fullName email")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

export default {
  listCases,
  getCaseById,
  updateCaseStatus,
};
