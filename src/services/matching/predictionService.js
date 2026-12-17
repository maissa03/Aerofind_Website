import LocationPrediction from "../../models/LocationPrediction.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Service de Prédictions de Localisation (Binôme 3)
 * Heuristique explicable à signaux pondérés (horaires, zones, parcours, réponses, historique).
 */

export const generateLocationPrediction = async (
  declarationId,
  { signals = {}, historyWindowDays = 90 },
) => {
  const decl = await Declaration.findById(declarationId);
  if (!decl) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // 1. Définition des zones candidates basées sur le parcours et la dernière zone vue
  const route = Array.isArray(signals.route) ? signals.route : [];
  const lastSeenZone = (
    signals.lastSeenZone ||
    decl.location?.zone ||
    ""
  ).trim();

  const candidateZoneMap = new Map();

  // Zone déclarée ou vue en dernier
  if (lastSeenZone) {
    candidateZoneMap.set(lastSeenZone.toUpperCase(), 0.35);
  }

  // Zones du parcours
  const defaultZoneWeights = {
    SECURITY: 0.4, // Point critique réputé d'oubli aux rayons X
    GATE: 0.3, // Attente et embarquement
    CHECKIN: 0.2, // Enregistrement
    SHOP: 0.25, // Boutiques / Duty free
    LOUNGE: 0.2, // Salons
    BAGGAGE: 0.15, // Récupération bagages
  };

  route.forEach((step, idx) => {
    const normalized = step.toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    const baseWeight = defaultZoneWeights[normalized] || 0.2;
    // Les dernières étapes du parcours ont une pondération temporelle plus forte
    const positionBoost = 1 + (idx / Math.max(1, route.length)) * 0.2;
    candidateZoneMap.set(
      normalized,
      (candidateZoneMap.get(normalized) || 0) + baseWeight * positionBoost,
    );
  });

  // Si aucune zone dans le parcours, ajouter des zones types par défaut
  if (candidateZoneMap.size === 0) {
    candidateZoneMap.set("SECURITY", 0.45);
    candidateZoneMap.set("GATE", 0.35);
    candidateZoneMap.set("CHECKIN", 0.2);
  }

  // 2. Intégration de l'historique sur la fenêtre historyWindowDays si des objets trouvés existent
  try {
    const windowStart = new Date(
      Date.now() - historyWindowDays * 24 * 60 * 60 * 1000,
    );
    const airportId = decl.location?.airportId;

    const historicalStats = await FoundObject.aggregate([
      {
        $match: {
          createdAt: { $gte: windowStart },
          ...(airportId ? { "foundLocation.airportId": airportId } : {}),
        },
      },
      {
        $group: {
          _id: { $toUpper: "$foundLocation.zone" },
          count: { $sum: 1 },
        },
      },
    ]);

    for (const stat of historicalStats) {
      if (stat._id && candidateZoneMap.has(stat._id)) {
        // Boost historique plafonné
        const historicalBoost = Math.min(0.2, (stat.count / 100) * 0.1);
        candidateZoneMap.set(
          stat._id,
          candidateZoneMap.get(stat._id) + historicalBoost,
        );
      }
    }
  } catch (err) {
    // Continuer avec les pondérations heuristiques
  }

  // 3. Normalisation des probabilités (somme = 1.0)
  const totalWeight = Array.from(candidateZoneMap.values()).reduce(
    (sum, w) => sum + w,
    0,
  );

  const zones = Array.from(candidateZoneMap.entries())
    .map(([zone, weight]) => {
      const probability = Math.round((weight / totalWeight) * 100) / 100;
      let confidence = "LOW";
      let explanation = `Zone candidate issue du parcours passager (${zone}).`;

      if (probability >= 0.45) {
        confidence = "HIGH";
        explanation = `Forte probabilité identifiée : zone ${zone} avec concentration élevée de pertes d'objets signalées.`;
      } else if (probability >= 0.25) {
        confidence = "MEDIUM";
        explanation = `Probabilité moyenne : zone ${zone} présente sur l'itinéraire du voyageur avant l'embarquement.`;
      }

      return {
        zone,
        probability,
        confidence,
        explanation,
      };
    })
    .sort((a, b) => b.probability - a.probability);

  // 4. Enregistrement de la prédiction
  const prediction = await LocationPrediction.create({
    declarationId: decl._id,
    signals,
    historyWindowDays,
    zones,
    status: "generated",
  });

  return {
    predictionId: prediction._id.toString(),
    zones: prediction.zones.map((z) => ({
      zone: z.zone,
      probability: z.probability,
    })),
  };
};

/**
 * Consulter les prédictions de localisation d'une déclaration
 */
export const getPredictionsForDeclaration = async (declarationId) => {
  const predictions = await LocationPrediction.find({ declarationId })
    .sort({ createdAt: -1 })
    .lean();

  return {
    predictions: predictions.map((p) => ({
      predictionId: p._id.toString(),
      zones: (p.zones || []).map((z) => ({
        zone: z.zone,
        probability: z.probability,
        confidence: z.confidence,
        explanation: z.explanation,
      })),
    })),
  };
};

/**
 * Confirmer ou corriger la zone réelle prédite
 */
export const submitPredictionFeedback = async (
  declarationId,
  predictionId,
  { actualZoneId, feedback, comment = "" },
) => {
  const prediction = await LocationPrediction.findById(predictionId);
  if (
    !prediction ||
    prediction.declarationId.toString() !== declarationId.toString()
  ) {
    throw new AppError("PREDICTION_NOT_FOUND");
  }

  const topZone = prediction.zones[0]?.zone;
  const isMatch =
    feedback === "correct_zone" ||
    (actualZoneId && topZone && actualZoneId.toUpperCase().includes(topZone));

  const status = isMatch ? "confirmed" : "corrected";

  prediction.status = status;
  prediction.feedback = {
    actualZoneId,
    comment,
    submittedAt: new Date(),
  };
  await prediction.save();

  return {
    predictionId: prediction._id.toString(),
    status,
  };
};

export default {
  generateLocationPrediction,
  getPredictionsForDeclaration,
  submitPredictionFeedback,
};
