import * as verificationService from "../services/matching/verificationService.js";

/**
 * Contrôleur de Vérification de Propriété (Binôme 3)
 */

export const requestVerification = async (req, res) => {
  /* #swagger.tags = ['Verification']
     #swagger.summary = 'Demander une vérification de propriété'
     #swagger.description = 'Génère une question secrète ou demande de preuve pour lever le doute sur un objet.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['question'],
             properties: {
               question: { type: 'string', example: 'Quel est le fond d\'écran ou le code PIN de l\'appareil ?' },
               expectedAnswer: { type: 'string', example: 'Photo de chat roux' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Demande de vérification enregistrée' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'MATCH_NOT_FOUND : Correspondance introuvable' }
  */
  const { id } = req.params;
  const { method, message, expiresInHours, questions } = req.body;

  const result = await verificationService.requestVerification(id, {
    method,
    message,
    expiresInHours,
    questions,
    user: req.user,
  });

  return res.status(201).json(result);
};

export const submitVerificationResponse = async (req, res) => {
  /* #swagger.tags = ['Verification']
     #swagger.summary = 'Soumettre une réponse de vérification'
     #swagger.description = 'Le voyageur soumet sa réponse pour prouver qu\'il est le légitime propriétaire.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['answer'],
             properties: {
               answer: { type: 'string', example: 'Une photo de chat roux sur fond vert' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Réponse soumise pour évaluation' }
     #swagger.responses[400] = { description: 'VERIFICATION_EXPIRED / Réponse invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'VERIFICATION_NOT_FOUND : Demande introuvable' }
     #swagger.responses[409] = { description: 'VERIFICATION_ALREADY_ANSWERED : Réponse déjà soumise' }
  */
  const { id } = req.params;
  const { verificationId, answers } = req.body;

  const result = await verificationService.submitVerificationResponse(id, {
    verificationId,
    answers,
    user: req.user,
  });

  return res.status(200).json(result);
};

export const getVerification = async (req, res) => {
  /* #swagger.tags = ['Verification']
     #swagger.summary = 'Consulter l\'état de vérification'
     #swagger.description = 'Affiche la question, l\'état de la réponse et la décision de validation de propriété.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la correspondance' }
     #swagger.responses[200] = { description: 'État de la vérification récupéré' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'VERIFICATION_NOT_FOUND : Vérification introuvable' }
  */
  const { id } = req.params;
  const result = await verificationService.getVerificationStatus(id);
  return res.status(200).json(result);
};

export default {
  requestVerification,
  submitVerificationResponse,
  getVerification,
};
