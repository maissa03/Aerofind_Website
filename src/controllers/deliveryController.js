import Delivery from "../models/Delivery.js";
import Case from "../models/Case.js";
import User from "../models/User.js";
import Setting from "../models/Setting.js";
import { AppError } from "../utils/AppError.js";

/**
 * Créer administrativement une livraison liée à un dossier de restitution
 */
export const createDelivery = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Planifier une livraison (Admin)'
     #swagger.description = 'Création d\'un ordre de livraison ou expédition à domicile pour un dossier de restitution.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['caseId', 'recipient', 'address', 'mode'],
             properties: {
               caseId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
               recipient: {
                 type: 'object',
                 required: ['name', 'phone'],
                 properties: {
                   name: { type: 'string', example: 'Arij Guizani' },
                   phone: { type: 'string', example: '+21620123456' },
                   email: { type: 'string', example: 'voyageur@aerofind.tn' }
                 }
               },
               address: {
                 type: 'object',
                 required: ['street', 'city', 'country'],
                 properties: {
                   street: { type: 'string', example: 'Avenue Habib Bourguiba' },
                   city: { type: 'string', example: 'Tunis' },
                   postalCode: { type: 'string', example: '1000' },
                   country: { type: 'string', example: 'Tunisie' }
                 }
               },
               mode: { type: 'string', enum: ['postal', 'courier', 'counter_pickup'], example: 'courier' },
               trackingNumber: { type: 'string', example: 'TRK-TN-2026-99' },
               scheduledAt: { type: 'string', format: 'date-time', example: '2026-12-01T14:00:00.000Z' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Livraison planifiée avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'CASE_NOT_FOUND : Dossier introuvable' }
     #swagger.responses[409] = { description: 'DELIVERY_ALREADY_EXISTS : Livraison déjà en cours pour ce dossier' }
  */
  const { caseId } = req.params;
  const { requestedBy, address } = req.body;

  const caseDoc = await Case.findById(caseId);
  if (!caseDoc) {
    throw new AppError("CASE_NOT_FOUND");
  }

  const requester = await User.findById(requestedBy);
  if (!requester) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Vérifier si une livraison active existe déjà pour ce dossier
  const existingDelivery = await Delivery.findOne({
    caseId,
    status: { $nin: ["delivered", "cancelled", "failed"] },
  });

  if (existingDelivery) {
    throw new AppError("DELIVERY_ALREADY_EXISTS");
  }

  // Récupération des frais depuis la configuration globale
  const setting = await Setting.findById("platform");
  const fee = setting?.restitutionDeliveryFees?.amount ?? 15;

  const delivery = await Delivery.create({
    caseId,
    requestedBy,
    address,
    fee,
    status: "requested",
    createdBy: req.user.id,
  });

  const created = await Delivery.findById(delivery._id)
    .populate("caseId")
    .populate("requestedBy", "fullName email phone")
    .populate("createdBy", "fullName email")
    .lean();

  return res.status(201).json({
    success: true,
    data: created,
  });
};

/**
 * Lister et filtrer les livraisons (admin / staff)
 */
export const listDeliveries = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les livraisons (Admin)'
     #swagger.description = 'Suivi des livraisons et expéditions en cours ou terminées.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['scheduled', 'in_transit', 'delivered', 'failed', 'cancelled'], description: 'Statut de livraison' }
     #swagger.parameters['caseId'] = { in: 'query', type: 'string', description: 'ID du dossier' }
     #swagger.responses[200] = { description: 'Liste des livraisons récupérée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    status,
    caseId,
    requestedBy,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (status) query.status = status;
  if (caseId) query.caseId = caseId;
  if (requestedBy) query.requestedBy = requestedBy;

  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [deliveries, total] = await Promise.all([
    Delivery.find(query)
      .populate("caseId")
      .populate("requestedBy", "fullName email phone")
      .populate("createdBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Delivery.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: deliveries,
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
 * Consulter une livraison par son ID
 */
export const getDeliveryById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter une livraison (Admin)'
     #swagger.description = 'Détails du suivi d\'expédition, transporteur et adresse de livraison.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la livraison' }
     #swagger.responses[200] = { description: 'Détails de la livraison trouvés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'DELIVERY_NOT_FOUND : Livraison introuvable' }
  */
  const { id } = req.params;

  const delivery = await Delivery.findById(id)
    .populate("caseId")
    .populate("requestedBy", "fullName email phone")
    .populate("createdBy", "fullName email")
    .lean();

  if (!delivery) {
    throw new AppError("DELIVERY_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: delivery,
  });
};

/**
 * Mettre à jour le statut et le suivi d'une livraison
 */
export const updateDeliveryStatus = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Modifier le statut d\'une livraison (Admin)'
     #swagger.description = 'Actualise le suivi de livraison (en transit, livré, échec, annulé).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la livraison' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['status'],
             properties: {
               status: { type: 'string', enum: ['scheduled', 'in_transit', 'delivered', 'failed', 'cancelled'], example: 'delivered' },
               deliveredAt: { type: 'string', format: 'date-time', example: '2026-12-02T16:00:00.000Z' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Statut de livraison mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Statut invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'DELIVERY_NOT_FOUND : Livraison introuvable' }
  */
  const { id } = req.params;
  const { status, scheduledAt, deliveredAt } = req.body;

  const delivery = await Delivery.findById(id);
  if (!delivery) {
    throw new AppError("DELIVERY_NOT_FOUND");
  }

  delivery.status = status;

  if (scheduledAt !== undefined) {
    delivery.scheduledAt = new Date(scheduledAt);
  }

  if (status === "delivered") {
    delivery.deliveredAt = deliveredAt ? new Date(deliveredAt) : new Date();
  }

  await delivery.save();

  const updated = await Delivery.findById(id)
    .populate("caseId")
    .populate("requestedBy", "fullName email phone")
    .populate("createdBy", "fullName email")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

export default {
  createDelivery,
  listDeliveries,
  getDeliveryById,
  updateDeliveryStatus,
};
