import * as matchingService from "../services/matching/matchingService.js";

/**
 * Contrôleur de Matching (Binôme 3)
 */

export const runMatches = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Lancer le matching en masse'
     #swagger.description = 'Déclenche le moteur de scoring IA pour calculer les correspondances d\'une ou plusieurs déclarations.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['declarationId'],
             properties: {
               declarationId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
               threshold: { type: 'number', minimum: 0, maximum: 1, default: 0.6, example: 0.7 }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Calcul du matching terminé' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { declarationIds, mode, limit } = req.body || {};
  const result = await matchingService.runMatching({
    declarationIds,
    mode,
    limit,
    user: req.user,
  });
  return res.status(200).json(result);
};

export const listMatches = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Lister les correspondances (Staff)'
     #swagger.description = 'Consultation de toutes les correspondances calculées avec filtres de statut et score minimal.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre d\'éléments par page' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['pending', 'accepted', 'rejected'], description: 'Statut du match' }
     #swagger.parameters['minScore'] = { in: 'query', type: 'number', minimum: 0, maximum: 1, description: 'Score minimal de confiance' }
     #swagger.responses[200] = { description: 'Liste des correspondances récupérée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle staff requis' }
  */
  const query = req.validated?.query || req.query || {};
  const { status, declarationId, page, limit } = query;

  const result = await matchingService.listMatches({
    status,
    declarationId,
    page: page ? parseInt(page, 10) : 1,
    limit: limit ? parseInt(limit, 10) : 20,
    user: req.user,
  });

  return res.status(200).json(result);
};

export const getMatchDetails = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Détails d\'une correspondance'
     #swagger.description = 'Récupère le détail des scores par critère (catégorie, description, lieu, date) d\'un match.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.responses[200] = { description: 'Détails du match retournés' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Accès refusé' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
  */
  const { id } = req.params;
  const result = await matchingService.getMatchById(id);
  return res.status(200).json(result);
};

export const getDeclarationMatches = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Correspondances d\'une déclaration'
     #swagger.description = 'Liste des objets potentiellement correspondants rattachés à une déclaration spécifique.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Correspondances de la déclaration récupérées' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Accès refusé' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { id } = req.params;
  const result = await matchingService.getMatchesForDeclaration(id);
  return res.status(200).json(result);
};

export const recalculateMatch = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Recalculer le score après nouvelle information'
     #swagger.description = 'Met à jour le score de similarité suite à l\'apport d\'éléments complémentaires.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['additionalClues'],
             properties: {
               additionalClues: { type: 'string', example: 'L\'étiquette porte le nom Guizani et un ruban bleu' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Nouveau score calculé' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
  */
  const { id } = req.params;
  const { reason, changedFields, force } = req.body;

  const result = await matchingService.recalculateMatch(id, {
    reason,
    changedFields,
    force,
  });

  return res.status(200).json(result);
};

export const acceptMatch = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Accepter une correspondance'
     #swagger.description = 'Valide le rapprochement et enclenche la création du dossier de restitution.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               comment: { type: 'string', example: 'Confirmation visuelle par l\'agent et le déclarant' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Correspondance acceptée et dossier initialisé' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
     #swagger.responses[409] = { description: 'MATCH_ALREADY_ACCEPTED / REJECTED : État déjà finalisé' }
  */
  const { id } = req.params;
  const { comment } = req.body;

  const result = await matchingService.acceptMatch(id, {
    comment,
    user: req.user,
  });

  return res.status(200).json(result);
};

export const rejectMatch = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Rejeter une correspondance'
     #swagger.description = 'Refuse le rapprochement proposé et consigne le motif du rejet.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['reason'],
             properties: {
               reason: { type: 'string', example: 'Marque et dimensions incompatibles après vérification' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Correspondance rejetée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Motif requis' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
     #swagger.responses[409] = { description: 'MATCH_ALREADY_ACCEPTED / REJECTED : État déjà finalisé' }
  */
  const { id } = req.params;
  const { reasonCode, comment } = req.body;

  const result = await matchingService.rejectMatch(id, {
    reasonCode,
    comment,
    user: req.user,
  });

  return res.status(200).json(result);
};

export const submitFeedback = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Envoyer un feedback sur une correspondance'
     #swagger.description = 'Permet d\'évaluer la pertinence de la proposition pour ajuster les futurs scorings.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['useful'],
             properties: {
               useful: { type: 'boolean', example: true },
               comments: { type: 'string', example: 'Correspondance très précise grâce au numéro de vol' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Feedback enregistré' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
  */
  const { id } = req.params;
  const { rating, reasonCode, comment } = req.body;

  const result = await matchingService.submitFeedback(id, {
    rating,
    reasonCode,
    comment,
    user: req.user,
  });

  return res.status(201).json(result);
};

export const recalculatePremiumMatches = async (req, res) => {
  /* #swagger.tags = ['Matches']
     #swagger.summary = 'Recalcul premium des matches avec probabilités de zone'
     #swagger.description = 'Intègre les probabilités géographiques pour affiner les correspondances d\'une déclaration.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['predictionId'],
             properties: {
               predictionId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d2' },
               boostFactor: { type: 'number', minimum: 1, maximum: 2, default: 1.2, example: 1.3 }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Matches recalculés avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { id } = req.params;
  const { predictionId, zoneWeight, includeExplanation } = req.body;

  const result = await matchingService.recalculatePremiumMatches(id, {
    predictionId,
    zoneWeight,
    includeExplanation,
    user: req.user,
  });

  return res.status(200).json(result);
};

export default {
  runMatches,
  listMatches,
  getMatchDetails,
  getDeclarationMatches,
  recalculateMatch,
  acceptMatch,
  rejectMatch,
  submitFeedback,
  recalculatePremiumMatches,
};
