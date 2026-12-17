import AuditLog from "../models/AuditLog.js";
import User from "../models/User.js";

/**
 * Consulter les journaux d'audit de la plateforme (lecture seule, réservé admin)
 */
export const listAuditLogs = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Consulter le journal d\'audit (Admin)'
     #swagger.description = 'Traçabilité complète des actions administratives et événements de sécurité.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['actorId'] = { in: 'query', type: 'string', description: 'ID de l\'utilisateur acteur' }
     #swagger.parameters['action'] = { in: 'query', type: 'string', description: 'Nom de l\'action (ex. report.create, user.suspend)' }
     #swagger.parameters['targetType'] = { in: 'query', type: 'string', description: 'Type de ressource ciblée' }
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Journaux d\'audit retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const {
    page = 1,
    limit = 10,
    actorId,
    action,
    targetType,
    targetId,
    from,
    to,
  } = req.validated?.query || req.query;

  const query = {};
  if (actorId) query.actorId = actorId;
  if (action) query.action = action;
  if (targetType) query.targetType = targetType;
  if (targetId) query.targetId = targetId;

  if (from || to) {
    query.timestamp = {};
    if (from) query.timestamp.$gte = new Date(from);
    if (to) query.timestamp.$lte = new Date(to);
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .populate("actorId", "fullName email role")
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    AuditLog.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: logs,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext,
    },
  });
};

export default {
  listAuditLogs,
};
