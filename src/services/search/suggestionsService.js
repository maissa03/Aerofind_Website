import SearchLog from "../../models/SearchLog.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";

/**
 * Récupère les suggestions ou recherches récentes de l'utilisateur
 */
export const getSuggestions = async ({ query = "", userId }) => {
  const q = (query || "").trim();

  // Sans q : 8 dernières recherches de l'utilisateur
  if (!q || q.length < 2) {
    const recentLogs = await SearchLog.find({ userId })
      .sort({ searchedAt: -1 })
      .limit(8)
      .select("text query searchedAt")
      .lean();

    const recent = recentLogs
      .map((log) => log.text || log.query)
      .filter(Boolean);

    return {
      recent,
      suggestions: [],
    };
  }

  // Avec q >= 2 caractères : 5 recherches récentes + 8 suggestions
  const regex = new RegExp(q, "i");

  const recentLogs = await SearchLog.find({
    userId,
    $or: [{ text: regex }, { query: regex }],
  })
    .sort({ searchedAt: -1 })
    .limit(5)
    .select("text query")
    .lean();

  const recent = recentLogs.map((log) => log.text || log.query).filter(Boolean);

  // Agrégation pour trouver 8 suggestions pertinentes (catégories, marques)
  const [categories, brands] = await Promise.all([
    Declaration.distinct("item.category", {
      "item.category": regex,
      deletedAt: null,
    }),
    Declaration.distinct("item.brand", {
      "item.brand": regex,
      deletedAt: null,
    }),
  ]);

  const candidateSuggestions = Array.from(new Set([...categories, ...brands]))
    .filter(Boolean)
    .slice(0, 8);

  return {
    recent,
    suggestions: candidateSuggestions,
  };
};

/**
 * Enregistre une recherche utilisateur de façon atomique et asynchrone (fire-and-forget)
 * Limite à 20 entrées par utilisateur, TTL 90 jours
 */
export const logSearchQuery = (userId, text) => {
  if (!userId || !text || text.trim().length < 2) return;

  const cleanText = text.trim();

  // Exécution asynchrone non-bloquante
  setImmediate(async () => {
    try {
      // Upsert atomique
      await SearchLog.findOneAndUpdate(
        { userId, query: cleanText },
        {
          $set: {
            text: cleanText,
            query: cleanText,
            searchedAt: new Date(),
          },
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
      );

      // Élagage : garder au maximum 20 entrées les plus récentes pour l'utilisateur
      const userLogs = await SearchLog.find({ userId })
        .sort({ searchedAt: -1 })
        .select("_id")
        .lean();

      if (userLogs.length > 20) {
        const toDeleteIds = userLogs.slice(20).map((l) => l._id);
        await SearchLog.deleteMany({ _id: { $in: toDeleteIds } });
      }
    } catch (err) {
      // Erreurs ignorées pour ne jamais bloquer la réponse
    }
  });
};

export default {
  getSuggestions,
  logSearchQuery,
};
