import Setting from "../models/Setting.js";

/**
 * Consulter les paramètres globaux de la plateforme (singleton _id: 'platform')
 */
export const getSettings = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter les paramètres système (Admin)'
     #swagger.description = 'Récupère la configuration globale de la plateforme (délais, seuils, plafonds bonus).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Paramètres système retournés' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  let setting = await Setting.findById("platform").lean();

  if (!setting) {
    // Initialisation automatique avec des valeurs conformes au schéma si absent
    setting = await Setting.create({
      _id: "platform",
      retentionDays: 90,
      matchingThreshold: 0.7,
      bonusMaxAmount: 100,
      restitutionDeliveryFees: {
        amount: 15,
        currency: "EUR",
      },
      updatedBy: req.user.id,
    });
    setting = setting.toObject();
  }

  return res.status(200).json({
    success: true,
    data: setting,
  });
};

/**
 * Modifier les paramètres globaux de la plateforme
 */
export const updateSettings = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Mettre à jour les paramètres système (Admin)'
     #swagger.description = 'Modifie les clés de configuration du système (rétention, seuils de matching).'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             required: ['key', 'value'],
             properties: {
               key: { type: 'string', example: 'matching_auto_threshold' },
               value: { example: 0.75 }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Paramètres mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Clé ou valeur invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { retentionDays, matchingThreshold, bonusMaxAmount, restitutionDeliveryFees } =
    req.body;

  const updateFields = {
    updatedBy: req.user.id,
  };

  if (retentionDays !== undefined) updateFields.retentionDays = retentionDays;
  if (matchingThreshold !== undefined) updateFields.matchingThreshold = matchingThreshold;
  if (bonusMaxAmount !== undefined) updateFields.bonusMaxAmount = bonusMaxAmount;
  if (restitutionDeliveryFees) {
    if (restitutionDeliveryFees.amount !== undefined) {
      updateFields["restitutionDeliveryFees.amount"] = restitutionDeliveryFees.amount;
    }
    if (restitutionDeliveryFees.currency !== undefined) {
      updateFields["restitutionDeliveryFees.currency"] = restitutionDeliveryFees.currency;
    }
  }

  const setting = await Setting.findByIdAndUpdate(
    "platform",
    { $set: updateFields },
    { returnDocument: "after", upsert: true, runValidators: true }
  ).lean();

  return res.status(200).json({
    success: true,
    data: setting,
  });
};

export default {
  getSettings,
  updateSettings,
};
