import Bonus from "../models/Bonus.js";
import Case from "../models/Case.js";
import FoundObject from "../models/FoundObject.js";
import Setting from "../models/Setting.js";
import { AppError } from "../utils/AppError.js";

/**
 * Attribuer un bonus au déclarant d'un objet trouvé
 */
export const createBonus = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Attribuer une récompense / bonus (Admin)'
     #swagger.description = 'Octroie un bonus financier ou une gratification au déclarant d\'un objet trouvé restitué.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['caseId', 'userId', 'amount'],
             properties: {
               caseId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
               userId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d2' },
               amount: { type: 'number', minimum: 1, example: 50 }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Bonus accordé avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'CASE_NOT_FOUND / USER_NOT_FOUND : Ressource introuvable' }
     #swagger.responses[409] = { description: 'BONUS_ALREADY_GRANTED : Bonus déjà attribué' }
     #swagger.responses[422] = { description: 'BONUS_LIMIT_EXCEEDED / BONUS_INVALID_RECIPIENT : Plafond dépassé ou mauvais bénéficiaire' }
  */
  const { caseId, userId, amount } = req.body;

  const caseDoc = await Case.findById(caseId);
  if (!caseDoc) {
    throw new AppError("CASE_NOT_FOUND");
  }

  // Unicité du bonus par dossier
  const existingBonus = await Bonus.findOne({ caseId });
  if (existingBonus) {
    throw new AppError("BONUS_ALREADY_GRANTED");
  }

  // Vérifier l'objet trouvé et s'assurer que le bénéficiaire est bien le déclarant
  const foundObject = await FoundObject.findById(caseDoc.foundObjectId);
  if (!foundObject) {
    throw new AppError("OBJECT_NOT_FOUND");
  }

  if (foundObject.reportedBy.toString() !== userId.toString()) {
    throw new AppError("BONUS_INVALID_RECIPIENT");
  }

  // Vérification du plafond fixé dans les paramètres
  const setting = await Setting.findById("platform");
  if (setting && amount > setting.bonusMaxAmount) {
    throw new AppError("BONUS_LIMIT_EXCEEDED");
  }

  const bonus = await Bonus.create({
    caseId,
    foundObjectId: caseDoc.foundObjectId,
    userId,
    amount,
    status: "granted",
    grantedBy: req.user.id,
  });

  const created = await Bonus.findById(bonus._id)
    .populate("caseId")
    .populate("foundObjectId")
    .populate("userId", "fullName email")
    .populate("grantedBy", "fullName email")
    .lean();

  return res.status(201).json({
    success: true,
    data: created,
  });
};

/**
 * Lister et filtrer les bonus (admin / staff)
 */
export const listBonuses = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les bonus attribués (Admin)'
     #swagger.description = 'Consultation et historique des gratifications distribuées.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['granted', 'cancelled'], description: 'Statut du bonus' }
     #swagger.parameters['userId'] = { in: 'query', type: 'string', description: 'ID du bénéficiaire' }
     #swagger.parameters['caseId'] = { in: 'query', type: 'string', description: 'ID du dossier' }
     #swagger.responses[200] = { description: 'Liste des bonus retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    userId,
    caseId,
    status,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (userId) query.userId = userId;
  if (caseId) query.caseId = caseId;
  if (status) query.status = status;

  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [bonuses, total] = await Promise.all([
    Bonus.find(query)
      .populate("caseId")
      .populate("foundObjectId")
      .populate("userId", "fullName email")
      .populate("grantedBy", "fullName email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Bonus.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: bonuses,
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
 * Annuler un bonus (réservé admin)
 */
export const cancelBonus = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Annuler un bonus (Admin)'
     #swagger.description = 'Annule une gratification précédemment accordée.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID du bonus' }
     #swagger.responses[200] = { description: 'Bonus annulé avec succès' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'BONUS_NOT_FOUND : Bonus introuvable' }
     #swagger.responses[409] = { description: 'BONUS_ALREADY_CANCELLED : Déjà annulé' }
  */
  const { id } = req.params;

  const bonus = await Bonus.findById(id);
  if (!bonus) {
    throw new AppError("BONUS_NOT_FOUND");
  }

  if (bonus.status === "cancelled") {
    throw new AppError("BONUS_ALREADY_CANCELLED");
  }

  bonus.status = "cancelled";
  await bonus.save();

  const updated = await Bonus.findById(id)
    .populate("caseId")
    .populate("foundObjectId")
    .populate("userId", "fullName email")
    .populate("grantedBy", "fullName email")
    .lean();

  return res.status(200).json({
    success: true,
    data: updated,
  });
};

export default {
  createBonus,
  listBonuses,
  cancelBonus,
};
