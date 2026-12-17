import * as predictionService from "../services/matching/predictionService.js";

/**
 * Contrôleur de Prédictions de Localisation (Binôme 3)
 */

export const createPrediction = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Prédire les zones probables de perte'
     #swagger.description = 'Analyse le parcours du voyageur et l\'historique pour estimer les zones probables de perte.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['passengerItinerary'],
             properties: {
               passengerItinerary: {
                 type: 'array',
                 items: { type: 'string' },
                 example: ['Enregistrement Terminal 1', 'Contrôle Police', 'Cafétéria Porte 12', 'Porte 14']
               }
             }
           }
         }
       }
     }
     #swagger.responses[201] = { description: 'Prédictions calculées avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { id } = req.params;
  const { signals, historyWindowDays } = req.body;

  const result = await predictionService.generateLocationPrediction(id, {
    signals,
    historyWindowDays,
    user: req.user,
  });

  return res.status(201).json(result);
};

export const getPredictions = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Consulter les prédictions de localisation'
     #swagger.description = 'Affiche les zones probables calculées, avec score de confiance et explications.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.responses[200] = { description: 'Prédictions de localisation retournées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'DECLARATION_NOT_FOUND : Déclaration introuvable' }
  */
  const { id } = req.params;
  const result = await predictionService.getPredictionsForDeclaration(id);
  return res.status(200).json(result);
};

export const submitPredictionFeedback = async (req, res) => {
  /* #swagger.tags = ['Premium Chat & Predictions']
     #swagger.summary = 'Confirmer ou corriger la zone réelle'
     #swagger.description = 'Retour d\'expérience sur la justesse de la zone prédite pour l\'apprentissage continu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la déclaration' }
     #swagger.parameters['predictionId'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d2', description: 'ID de la prédiction' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['wasAccurate'],
             properties: {
               wasAccurate: { type: 'boolean', example: true },
               actualZone: { type: 'string', example: 'Porte d\'embarquement 14' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Feedback de prédiction enregistré' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'PREMIUM_REQUIRED : Abonnement Premium requis' }
     #swagger.responses[404] = { description: 'PREDICTION_NOT_FOUND : Prédiction introuvable' }
  */
  const { id, predictionId } = req.params;
  const { actualZoneId, feedback, comment } = req.body;

  const result = await predictionService.submitPredictionFeedback(
    id,
    predictionId,
    {
      actualZoneId,
      feedback,
      comment,
    },
  );

  return res.status(200).json(result);
};

export default {
  createPrediction,
  getPredictions,
  submitPredictionFeedback,
};
