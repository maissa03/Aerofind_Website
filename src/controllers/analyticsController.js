import analyticsService from "../services/analyticsService.js";

/**
 * 1. GET /api/admin/analytics/overview
 * Retourne les indicateurs clés de performance (KPIs)
 */
export const getOverview = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Vue d\'ensemble des métriques globales (Admin)'
     #swagger.description = 'Indicateurs clés de performance : taux de restitution, volumes d\'objets, activité récente.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Métriques globales retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { from, to } = req.validated?.query || req.query;
  const data = await analyticsService.getOverviewKPIs({ from, to });

  return res.status(200).json({
    success: true,
    data,
  });
};

/**
 * 2. GET /api/admin/analytics/lost-found
 * Retourne l'évolution temporelle des pertes et objets trouvés
 */
export const getLostFound = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Statistiques temporelles perdus vs trouvés (Admin)'
     #swagger.description = 'Agrégation chronologique des flux d\'objets perdus et trouvés.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['groupBy'] = { in: 'query', type: 'string', enum: ['day', 'week', 'month'], default: 'day', description: 'Pas d\'agrégation' }
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Statistiques temporelles retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { from, to, groupBy } = req.validated?.query || req.query;
  const data = await analyticsService.getLostFoundSeries({ from, to, groupBy });

  return res.status(200).json({
    success: true,
    data,
  });
};

/**
 * 3. GET /api/admin/analytics/recovery
 * Retourne les métriques de restitution des objets
 */
export const getRecovery = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Taux et délais de restitution (Admin)'
     #swagger.description = 'Analyse des taux de succès et du délai moyen entre déclaration et remise effective.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Taux et délais calculés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { from, to } = req.validated?.query || req.query;
  const data = await analyticsService.getRecoveryStats({ from, to });

  return res.status(200).json({
    success: true,
    data,
  });
};

/**
 * 4. GET /api/admin/analytics/matching
 * Retourne les statistiques d'efficacité et d'acceptation du matching
 */
export const getMatching = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Performance du moteur de matching IA (Admin)'
     #swagger.description = 'Distribution des scores de confiance et taux d\'acceptation des correspondances.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Métriques de matching retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { from, to } = req.validated?.query || req.query;
  const data = await analyticsService.getMatchingStats({ from, to });

  return res.status(200).json({
    success: true,
    data,
  });
};

/**
 * 5. GET /api/admin/analytics/reports
 * Retourne les volumes de signalements par statut exact
 */
export const getReports = async (req, res) => {
  /* #swagger.tags = ['Admin - Analytics']
     #swagger.summary = 'Statistiques de modération et signalements (Admin)'
     #swagger.description = 'Volume, délais de traitement et motifs fréquents des signalements reçus.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['from'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de début' }
     #swagger.parameters['to'] = { in: 'query', type: 'string', format: 'date-time', description: 'Date de fin' }
     #swagger.responses[200] = { description: 'Statistiques de modération retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { from, to } = req.validated?.query || req.query;
  const data = await analyticsService.getReportStats({ from, to });

  return res.status(200).json({
    success: true,
    data,
  });
};

export default {
  getOverview,
  getLostFound,
  getRecovery,
  getMatching,
  getReports,
};
