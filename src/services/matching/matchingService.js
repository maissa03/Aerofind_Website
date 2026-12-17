import Match from "../../models/Match.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import Claim from "../../models/Claim.js";
import Case from "../../models/Case.js";
import Setting from "../../models/Setting.js";
import Notification from "../../models/Notification.js";
import LocationPrediction from "../../models/LocationPrediction.js";
import { calculateMatchScore } from "../search/scoring.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Service de Matching pour le Binôme 3
 */

/**
 * Lancer ou recalculer le matching de manière synchrone (avec retour de jobId de suivi)
 */
export const runMatching = async ({
  declarationIds = [],
  limit = 100,
  user,
}) => {
  // 1. Récupération du seuil minimal depuis les paramètres de la plateforme
  let threshold = 0.2;
  try {
    const platformSetting = await Setting.findById("platform").lean();
    if (
      platformSetting &&
      typeof platformSetting.matchingThreshold === "number"
    ) {
      threshold = platformSetting.matchingThreshold;
    }
  } catch (err) {
    // Seuil par défaut 0.2
  }

  // 2. Recherche des déclarations à traiter
  const declQuery = {
    deletedAt: null,
    isHidden: { $ne: true },
    status: { $nin: ["closed", "resolved", "cancelled"] },
  };

  if (declarationIds && declarationIds.length > 0) {
    declQuery._id = { $in: declarationIds };
  } else if (user && user.role === "traveler") {
    declQuery.userId = user.id;
  }

  const lostDeclarations = await Declaration.find(declQuery)
    .limit(limit)
    .lean();

  // 3. Recherche des objets trouvés actifs candidats
  const foundQuery = {
    deletedAt: null,
    isHidden: { $ne: true },
    status: { $nin: ["returned", "disposed", "cancelled"] },
  };

  const foundObjects = await FoundObject.find(foundQuery)
    .limit(limit * 2)
    .lean();

  let matchedCount = 0;

  // 4. Calcul déterministe des correspondances
  for (const lostDoc of lostDeclarations) {
    for (const foundDoc of foundObjects) {
      const scoringResult = calculateMatchScore(lostDoc, foundDoc);

      if (scoringResult.score >= threshold) {
        // Recherche d'un match existant
        const existingMatch = await Match.findOne({
          declarationId: lostDoc._id,
          foundObjectId: foundDoc._id,
        });

        if (existingMatch) {
          // Règle 235 : un couple refusé n'est reproposé que si le nouveau score dépasse l'ancien d'au moins 0.15
          if (existingMatch.status === "rejected") {
            if (scoringResult.score - existingMatch.score < 0.15) {
              continue; // On ne change pas le statut
            }
            existingMatch.status = "pending";
          }

          existingMatch.score = scoringResult.score;
          existingMatch.signals = scoringResult.signals;
          existingMatch.matchedFeatures = scoringResult.matchedSignals;
          existingMatch.scoreVersion = (existingMatch.scoreVersion || 1) + 1;
          await existingMatch.save();
          matchedCount++;
        } else {
          // Nouveau match
          const newMatch = await Match.create({
            declarationId: lostDoc._id,
            foundObjectId: foundDoc._id,
            score: scoringResult.score,
            scoreVersion: 1,
            signals: scoringResult.signals,
            matchedFeatures: scoringResult.matchedSignals,
            status: "pending",
          });

          // Notification pour le voyageur propriétaire de la déclaration
          if (lostDoc.userId) {
            await Notification.create({
              userId: lostDoc.userId,
              type: "match",
              title: "Nouvelle correspondance potentielle",
              body: `Un objet trouvé correspond potentiellement à votre déclaration #${lostDoc._id}.`,
              data: {
                matchId: newMatch._id,
                declarationId: lostDoc._id,
              },
            }).catch((err) =>
              console.error(
                "[Notification] Échec création notification match:",
                err.message,
              ),
            );
          }

          matchedCount++;
        }
      }
    }
  }

  const requestedCount =
    declarationIds.length > 0 ? declarationIds.length : lostDeclarations.length;
  const jobId = `job_match_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  return {
    jobId,
    status: "queued",
    requested: requestedCount,
  };
};

/**
 * Lister les correspondances avec filtres et pagination (format Excel)
 */
export const listMatches = async ({
  status,
  declarationId,
  page = 1,
  limit = 20,
  user,
}) => {
  const query = {};

  if (status) {
    if (status === "pending" || status === "suggested") {
      query.status = { $in: ["pending", "suggested"] };
    } else if (status === "accepted" || status === "confirmed") {
      query.status = { $in: ["accepted", "confirmed"] };
    } else {
      query.status = status;
    }
  }

  if (declarationId) {
    query.declarationId = declarationId;
  }

  // Si l'utilisateur est un voyageur, il ne doit voir que les matches de ses propres déclarations
  if (user && user.role === "traveler") {
    const userDeclarations = await Declaration.find({ userId: user.id })
      .select("_id")
      .lean();
    const declIds = userDeclarations.map((d) => d._id);
    query.declarationId = { $in: declIds };
  }

  const skip = (page - 1) * limit;

  const [matches, total] = await Promise.all([
    Match.find(query)
      .sort({ score: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Match.countDocuments(query),
  ]);

  const items = matches.map((m) => ({
    id: m._id.toString(),
    score: m.score,
    status: m.status === "confirmed" ? "accepted" : m.status,
  }));

  return {
    items,
    total,
    page,
    pageSize: limit,
  };
};

/**
 * Obtenir les détails complets d'un match
 */
export const getMatchById = async (matchId) => {
  const match = await Match.findById(matchId).lean();
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  return {
    id: match._id.toString(),
    declarationId: match.declarationId.toString(),
    candidateDeclarationId: match.foundObjectId.toString(),
    score: match.score,
    status: match.status === "confirmed" ? "accepted" : match.status,
    signals: match.signals || {},
  };
};

/**
 * Obtenir les matches associés à une déclaration donnée
 */
export const getMatchesForDeclaration = async (declarationId) => {
  const matches = await Match.find({ declarationId })
    .sort({ score: -1 })
    .lean();

  const items = matches.map((m) => ({
    id: m._id.toString(),
    foundObjectId: m.foundObjectId?.toString(),
    score: m.score,
    status: m.status,
  }));

  return {
    declarationId: declarationId.toString(),
    items,
    total: items.length,
  };
};

/**
 * Recalculer le score d'un match existant
 */
export const recalculateMatch = async (
  matchId,
  { reason, changedFields = [], force = false },
) => {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  const [lostDoc, foundDoc] = await Promise.all([
    Declaration.findById(match.declarationId).lean(),
    FoundObject.findById(match.foundObjectId).lean(),
  ]);

  if (!lostDoc || !foundDoc) {
    throw new AppError("RESOURCE_NOT_FOUND");
  }

  const previousScore = match.score;
  const scoringResult = calculateMatchScore(lostDoc, foundDoc);

  // Règle 235 : couple refusé non reproposé sans +0.15 de gain, sauf si forcé
  if (match.status === "rejected" && !force) {
    if (scoringResult.score - previousScore < 0.15) {
      return {
        matchId: match._id.toString(),
        previousScore,
        score: match.score,
        scoreVersion: match.scoreVersion,
      };
    }
  }

  match.score = scoringResult.score;
  match.signals = scoringResult.signals;
  match.matchedFeatures = scoringResult.matchedSignals;
  match.scoreVersion = (match.scoreVersion || 1) + 1;
  await match.save();

  return {
    matchId: match._id.toString(),
    previousScore,
    score: match.score,
    scoreVersion: match.scoreVersion,
  };
};

/**
 * Accepter une correspondance (crée ou lie Claim et Case de restitution)
 */
export const acceptMatch = async (matchId, { comment = "", user }) => {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  if (match.status === "accepted" || match.status === "confirmed") {
    throw new AppError("MATCH_ALREADY_ACCEPTED");
  }

  const decl = await Declaration.findById(match.declarationId);
  if (!decl) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // 1. Recherche ou création du Claim lié
  let claim = await Claim.findOne({
    matchId: match._id,
  });

  if (!claim) {
    claim = await Claim.findOne({
      foundObjectId: match.foundObjectId,
      userId: decl.userId,
    });
  }

  if (!claim) {
    claim = await Claim.create({
      foundObjectId: match.foundObjectId,
      userId: decl.userId,
      matchId: match._id,
      status: "approved",
      verification: {
        method: "proof_of_ownership",
        notes: comment || "Correspondance confirmée par l'utilisateur",
        verifiedAt: new Date(),
        verifiedBy: user?._id || null,
      },
    });
  } else {
    claim.status = "approved";
    if (user) claim.verification.verifiedBy = user._id;
    claim.verification.verifiedAt = new Date();
    await claim.save();
  }

  // 2. Recherche ou création du Case de restitution
  let caseDoc = await Case.findOne({
    claimId: claim._id,
  });

  if (!caseDoc) {
    caseDoc = await Case.findOne({
      foundObjectId: match.foundObjectId,
    });
  }

  if (!caseDoc) {
    caseDoc = await Case.create({
      foundObjectId: match.foundObjectId,
      claimId: claim._id,
      status: "open",
    });
  }

  // 3. Mise à jour du match
  match.status = "accepted";
  await match.save();

  return {
    matchId: match._id.toString(),
    status: "accepted",
    caseId: caseDoc._id.toString(),
  };
};

/**
 * Refuser une correspondance
 */
export const rejectMatch = async (
  matchId,
  { reasonCode, comment = "", user },
) => {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  if (match.status === "rejected") {
    throw new AppError("MATCH_ALREADY_REJECTED");
  }

  match.status = "rejected";
  match.rejectionReason = {
    reasonCode,
    comment,
    rejectedAt: new Date(),
    rejectedBy: user?._id || null,
  };
  await match.save();

  return {
    matchId: match._id.toString(),
    status: "rejected",
  };
};

/**
 * Enregistrer un feedback utilisateur sur une correspondance
 */
export const submitFeedback = async (
  matchId,
  { rating, reasonCode, comment = "", user },
) => {
  const match = await Match.findById(matchId);
  if (!match) {
    throw new AppError("MATCH_NOT_FOUND");
  }

  const feedbackEntry = {
    rating,
    reasonCode,
    comment,
    submittedBy: user?._id || null,
    createdAt: new Date(),
  };

  match.feedbacks.push(feedbackEntry);
  await match.save();

  const savedFeedback = match.feedbacks[match.feedbacks.length - 1];

  return {
    feedbackId: savedFeedback._id.toString(),
    createdAt: savedFeedback.createdAt.toISOString(),
  };
};

/**
 * Recalculer le matching premium avec les probabilités de zone et renormalisation des poids
 */
export const recalculatePremiumMatches = async (
  declarationId,
  { predictionId, zoneWeight = 0.35, includeExplanation = true, user },
) => {
  const [decl, prediction] = await Promise.all([
    Declaration.findById(declarationId),
    LocationPrediction.findById(predictionId),
  ]);

  if (!decl) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  if (
    !prediction ||
    prediction.declarationId.toString() !== declarationId.toString()
  ) {
    throw new AppError("PREDICTION_NOT_FOUND");
  }

  // 1. Objets trouvés candidats
  const foundObjects = await FoundObject.find({
    deletedAt: null,
    isHidden: { $ne: true },
    status: { $nin: ["returned", "disposed", "cancelled"] },
  }).lean();

  const results = [];
  const boundedZoneWeight = Math.max(0, Math.min(1, zoneWeight));
  // Facteur d'échelle pour renormaliser les 5 autres critères standard (somme initiale = 0.85)
  const nonZoneScale = (1 - boundedZoneWeight) / 0.85;

  for (const foundDoc of foundObjects) {
    const baseResult = calculateMatchScore(decl, foundDoc);
    const signals = baseResult.signals || {};

    const foundZone = (foundDoc.foundLocation?.zone || "").trim().toUpperCase();
    let zoneProbability = 0.05;

    if (foundZone && prediction.zones && prediction.zones.length > 0) {
      const matchedPredZone = prediction.zones.find(
        (z) =>
          z.zone.toUpperCase().includes(foundZone) ||
          foundZone.includes(z.zone.toUpperCase()),
      );
      if (matchedPredZone) {
        zoneProbability = matchedPredZone.probability;
      }
    }

    // Calcul renormalisé garantissant somme des poids = 1.00
    const categoryPart = (signals.category || 0) * 0.35 * nonZoneScale;
    const colorPart = (signals.color || 0) * 0.15 * nonZoneScale;
    const brandPart = (signals.brand || 0) * 0.15 * nonZoneScale;
    const datePart = (signals.date || 0) * 0.1 * nonZoneScale;
    const textPart = (signals.text || 0) * 0.1 * nonZoneScale;
    const locationPart = zoneProbability * boundedZoneWeight;

    const rawTotal =
      categoryPart + colorPart + brandPart + datePart + textPart + locationPart;
    const finalScore = Math.min(
      1,
      Math.max(0, Math.round(rawTotal * 100) / 100),
    );

    if (finalScore >= 0.2) {
      let match = await Match.findOne({
        declarationId: decl._id,
        foundObjectId: foundDoc._id,
      });

      if (!match) {
        match = await Match.create({
          declarationId: decl._id,
          foundObjectId: foundDoc._id,
          score: finalScore,
          scoreVersion: 1,
          status: "pending",
          signals: {
            ...signals,
            zoneProbability,
            zoneWeight: boundedZoneWeight,
          },
        });
      } else {
        match.score = finalScore;
        match.scoreVersion = (match.scoreVersion || 1) + 1;
        match.signals = {
          ...signals,
          zoneProbability,
          zoneWeight: boundedZoneWeight,
        };
        await match.save();
      }

      const matchOutput = {
        matchId: match._id.toString(),
        foundObjectId: foundDoc._id.toString(),
        score: match.score,
      };

      if (includeExplanation) {
        matchOutput.explanation = `Score pondéré premium avec probabilité de zone ${Math.round(zoneProbability * 100)}% et poids de zone ${Math.round(boundedZoneWeight * 100)}%.`;
      }

      results.push(matchOutput);
    }
  }

  results.sort((a, b) => b.score - a.score);

  return {
    matches: results,
  };
};

export default {
  runMatching,
  listMatches,
  getMatchById,
  getMatchesForDeclaration,
  recalculateMatch,
  acceptMatch,
  rejectMatch,
  submitFeedback,
  recalculatePremiumMatches,
};
