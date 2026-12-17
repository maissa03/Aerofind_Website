import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import { calculateMatchScore } from "./scoring.js";
import {
  serializeDeclaration,
  formatPublicView,
  formatAgentView,
} from "./visibility.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Recherche des correspondances potentielles (matches) calculées à la volée via scoring.js
 */
export const findMatchesOnTheFly = async ({
  declarationId,
  user,
  page = 1,
  limit = 10,
}) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";

  // 1. Recherche de la déclaration source (lost ou found)
  let sourceDoc = await Declaration.findById(declarationId).lean();
  let sourceType = "lost";

  if (!sourceDoc) {
    sourceDoc = await FoundObject.findById(declarationId).lean();
    sourceType = "found";
  }

  if (!sourceDoc) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // 2. Contrôle d'accès : propriétaire de la déclaration ou staff/admin
  const ownerId = (sourceDoc.userId || sourceDoc.reportedBy)?.toString();
  if (!isStaffOrAdmin && ownerId !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  // 3. Recherche des candidats de type opposé (vue publique / statut actif)
  let candidates = [];
  if (sourceType === "lost") {
    // La source est un objet perdu -> on cherche parmi les objets trouvés
    candidates = await FoundObject.find({
      deletedAt: null,
      isHidden: { $ne: true },
      "moderation.status": { $ne: "flagged" },
      status: { $in: ["reported", "stored"] },
    })
      .limit(300)
      .lean();
  } else {
    // La source est un objet trouvé -> on cherche parmi les objets perdus
    candidates = await Declaration.find({
      deletedAt: null,
      isHidden: { $ne: true },
      "moderation.status": { $ne: "flagged" },
      status: "open",
    })
      .limit(300)
      .lean();
  }

  // 4. Calcul du score pour chaque candidat
  const scored = [];
  for (const cand of candidates) {
    const lostItem = sourceType === "lost" ? sourceDoc : cand;
    const foundItem = sourceType === "lost" ? cand : sourceDoc;

    const matchResult = calculateMatchScore(lostItem, foundItem);
    if (matchResult.score >= 0.2) {
      scored.push({
        declarationId: cand._id.toString(),
        id: cand._id.toString(),
        score: matchResult.score,
        confidence: matchResult.confidence,
        signals: matchResult.signals,
        doc: cand,
      });
    }
  }

  // 5. Tri par score décroissant
  scored.sort((a, b) => b.score - a.score);

  // 6. Pagination
  const total = scored.length;
  const skip = (page - 1) * limit;
  const paginated = scored.slice(skip, skip + limit);

  const formattedData = paginated.map((item) => ({
    declarationId: item.declarationId,
    id: item.id,
    score: item.score,
    confidence: item.confidence,
    signals: item.signals,
    data: isStaffOrAdmin
      ? formatAgentView(item.doc)
      : formatPublicView(item.doc),
  }));

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    success: true,
    data: formattedData,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  };
};

/**
 * Recherche des déclarations similaires à une déclaration donnée
 */
export const findSimilarDeclarations = async ({
  declarationId,
  user,
  page = 1,
  limit = 10,
}) => {
  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";

  let sourceDoc = await Declaration.findById(declarationId).lean();
  let Model = Declaration;

  if (!sourceDoc) {
    sourceDoc = await FoundObject.findById(declarationId).lean();
    Model = FoundObject;
  }

  if (!sourceDoc) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // Contrôle d'accès : propriétaire ou staff/admin
  const ownerId = (sourceDoc.userId || sourceDoc.reportedBy)?.toString();
  if (!isStaffOrAdmin && ownerId !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  // Recherche dans la même collection
  const category = sourceDoc.item?.category;
  const query = {
    _id: { $ne: sourceDoc._id },
    deletedAt: null,
    isHidden: { $ne: true },
    ...(category ? { "item.category": category } : {}),
  };

  const candidates = await Model.find(query).limit(200).lean();

  const scored = [];
  for (const cand of candidates) {
    const matchResult = calculateMatchScore(sourceDoc, cand);
    if (matchResult.score >= 0.2) {
      scored.push({
        id: cand._id.toString(),
        score: matchResult.score,
        confidence: matchResult.confidence,
        signals: matchResult.signals,
        doc: cand,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const total = scored.length;
  const skip = (page - 1) * limit;
  const paginated = scored.slice(skip, skip + limit);

  return {
    success: true,
    data: paginated.map((item) => ({
      id: item.id,
      score: item.score,
      confidence: item.confidence,
      signals: item.signals,
      data: isStaffOrAdmin
        ? formatAgentView(item.doc)
        : formatPublicView(item.doc),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNext: page < Math.ceil(total / limit),
    },
  };
};

export default {
  findMatchesOnTheFly,
  findSimilarDeclarations,
};
