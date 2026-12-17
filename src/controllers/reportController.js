import Report from "../models/Report.js";
import User from "../models/User.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Claim from "../models/Claim.js";
import { AppError } from "../utils/AppError.js";

/**
 * Créer un signalement (utilisateurs authentifiés)
 */
export const createReport = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Créer un signalement'
     #swagger.description = 'Signale un contenu abusif, une annonce suspecte ou un comportement frauduleux.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['targetType', 'targetId', 'reason'],
             properties: {
               targetType: { type: 'string', enum: ['declaration', 'found_object', 'user', 'message'], example: 'declaration' },
               targetId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
               reason: { type: 'string', enum: ['spam', 'fraud', 'inappropriate', 'duplicate', 'other'], example: 'spam' },
               description: { type: 'string', example: 'Annonce suspecte en doublon avec fausses informations' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Signalement créé avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const { targetType, targetId, reason } = req.body;

  // Vérification stricte de l'existence de la cible selon son type
  switch (targetType) {
    case "user": {
      const user = await User.findById(targetId);
      if (!user) throw new AppError("USER_NOT_FOUND");
      break;
    }
    case "declaration": {
      const decl = await Declaration.findById(targetId);
      if (!decl) throw new AppError("DECLARATION_NOT_FOUND");
      break;
    }
    case "found_object": {
      const found = await FoundObject.findById(targetId);
      if (!found) throw new AppError("OBJECT_NOT_FOUND");
      break;
    }
    case "claim": {
      const claim = await Claim.findById(targetId);
      if (!claim) throw new AppError("CLAIM_NOT_FOUND");
      break;
    }
    default:
      throw new AppError("RESOURCE_NOT_FOUND");
  }

  const report = await Report.create({
    reporterId: req.user.id,
    targetType,
    targetId,
    reason,
    status: "open",
  });

  const created = await Report.findById(report._id)
    .populate("reporterId", "fullName email")
    .lean();

  return res.status(201).json({
    success: true,
    data: created,
  });
};

/**
 * Lister et filtrer les signalements (admin / staff)
 */
export const listReports = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les signalements (Admin)'
     #swagger.description = 'Consultation et filtrage des signalements soumis par les utilisateurs.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['pending', 'investigating', 'resolved', 'dismissed'], description: 'Statut du signalement' }
     #swagger.parameters['reason'] = { in: 'query', type: 'string', description: 'Motif du signalement' }
     #swagger.parameters['targetType'] = { in: 'query', type: 'string', description: 'Type de cible' }
     #swagger.responses[200] = { description: 'Liste des signalements retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    status,
    targetType,
    reporterId,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (status) query.status = status;
  if (targetType) query.targetType = targetType;
  if (reporterId) query.reporterId = reporterId;

  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [reports, total] = await Promise.all([
    Report.find(query)
      .populate("reporterId", "fullName email")
      .populate("handledBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Report.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: reports,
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
 * Consulter un signalement par son ID
 */
export const getReportById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Détails d\'un signalement (Admin)'
     #swagger.description = 'Consulte les détails, la cible et l\'historique d\'un signalement.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID du signalement' }
     #swagger.responses[200] = { description: 'Détails du signalement trouvés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'REPORT_NOT_FOUND : Signalement introuvable' }
  */
  const { id } = req.params;

  const report = await Report.findById(id)
    .populate("reporterId", "fullName email")
    .populate("handledBy", "fullName email")
    .lean();

  if (!report) {
    throw new AppError("REPORT_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: report,
  });
};

/**
 * Mettre à jour le statut d'un signalement (prise en charge, résolution, rejet)
 */
export const updateReportStatus = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Traiter un signalement (Admin)'
     #swagger.description = 'Modifie le statut d\'un signalement (investigating, resolved, dismissed) avec note de modération.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID du signalement' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['status'],
             properties: {
               status: { type: 'string', enum: ['pending', 'investigating', 'resolved', 'dismissed'], example: 'resolved' },
               moderationNotes: { type: 'string', example: 'Annonce vérifiée et retirée par l\'équipe de modération' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Statut du signalement mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Statut invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'REPORT_NOT_FOUND : Signalement introuvable' }
  */
  const { id } = req.params;
  const { status } = req.body;

  const report = await Report.findById(id);
  if (!report) {
    throw new AppError("REPORT_NOT_FOUND");
  }

  report.status = status;
  report.handledBy = req.user.id;
  await report.save();

  const updated = await Report.findById(id)
    .populate("reporterId", "fullName email")
    .populate("handledBy", "fullName email")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

export default {
  createReport,
  listReports,
  getReportById,
  updateReportStatus,
};
