import * as chatService from "../services/matching/chatService.js";

/**
 * Contrôleur Chatbot Premium (Binôme 3)
 */

export const createSession = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Démarrer une session de chat guidée'
     #swagger.description = 'Ouvre un questionnaire interactif pour collecter des indices complémentaires sur un objet perdu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['declarationId'],
             properties: {
               declarationId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Session de chat initialisée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { declarationId, language, channel } = req.body;
  const result = await chatService.createSession({
    declarationId,
    language,
    channel,
    user: req.user,
  });
  return res.status(201).json(result);
};

export const getSession = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Consulter les échanges du chat'
     #swagger.description = 'Récupère la liste des questions et réponses échangées au cours de la session.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['sessionId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la session' }
     #swagger.responses[200] = { description: 'Session récupérée avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'CHAT_CONVERSATION_NOT_FOUND : Session introuvable' }
  */
  const { sessionId } = req.params;
  const result = await chatService.getSession(sessionId, req.user);
  return res.status(200).json(result);
};

export const sendMessage = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Répondre et obtenir la prochaine question ciblée'
     #swagger.description = 'Envoie la réponse de l\'utilisateur et génère automatiquement la question de précision suivante.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['sessionId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la session' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['message'],
             properties: {
               message: { type: 'string', example: 'L\'ordinateur portable a une coque transparente avec un autocollant Docker' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Message pris en compte et réponse générée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Message requis' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'CHAT_CONVERSATION_NOT_FOUND : Session introuvable' }
     #swagger.responses[422] = { description: 'CHAT_CONVERSATION_CLOSED : Session clôturée' }
  */
  const { sessionId } = req.params;
  const { questionId, answer, clientMessageId } = req.body;
  const result = await chatService.sendMessage(sessionId, {
    questionId,
    answer,
    clientMessageId,
    user: req.user,
  });
  return res.status(200).json(result);
};

export const completeSession = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Terminer le questionnaire et structurer les indices'
     #swagger.description = 'Clôture la session et synthétise l\'ensemble des indices recueillis.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['sessionId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la session' }
     #swagger.requestBody = {
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               summaryNotes: { type: 'string', example: 'Indices confirmés : coque transparente, sticker Docker' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Session terminée et synthèse enregistrée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'CHAT_CONVERSATION_NOT_FOUND : Session introuvable' }
  */
  const { sessionId } = req.params;
  const { confirm, consentToUseForMatching } = req.body;
  const result = await chatService.completeSession(sessionId, {
    confirm,
    consentToUseForMatching,
    user: req.user,
  });
  return res.status(200).json(result);
};

export default {
  createSession,
  getSession,
  sendMessage,
  completeSession,
};
