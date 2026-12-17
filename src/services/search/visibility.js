/**
 * Service de sérialisation selon le rôle de l'utilisateur.
 * Protège rigoureusement les données sensibles 

/**
 * Filtre de visibilité pour les requêtes MongoDB (exclut les éléments masqués, supprimés ou en modération)
 */
export const getVisibilityQueryFilter = (userRole) => {
  if (userRole === "admin" || userRole === "staff") {
    return {
      deletedAt: null,
    };
  }

  // Pour les voyageurs ou requêtes publiques
  return {
    deletedAt: null,
    isHidden: { $ne: true },
    "moderation.status": { $ne: "flagged" },
  };
};

/**
 * Sérialisation pour la vue publique (voyageur ou non connecté)
 * Ne divulgue JAMAIS : identité déclarant, preuves de propriété, numéros de série, notes internes, modération.
 */
export const formatPublicView = (doc) => {
  if (!doc) return null;
  const raw = doc.toObject ? doc.toObject() : doc;

  const item = raw.item || {};
  const location = raw.location || raw.foundLocation || {};
  const description = item.description || raw.description || "";
  const shortDescription =
    description.length > 120 ? `${description.slice(0, 117)}...` : description;

  return {
    id: raw._id?.toString() || raw.id,
    type: raw.type || (raw.reportedBy ? "found" : "lost"),
    category: item.category || raw.category || null,
    color: item.colors || raw.colors || [],
    brand: item.brand || raw.brand || null,
    title: item.title || raw.title || item.category || "Objet",
    description: shortDescription,
    airport: {
      code: location.airportId || raw.airportId || null,
      terminal: location.terminal || raw.terminal || null,
      name: location.airportName || raw.airportName || null,
    },
    zone: location.zone || raw.zone || null,
    flightNumber: raw.flightNumber || null,
    date: raw.lostAt || raw.foundAt || raw.createdAt || null,
    status: raw.status,
    thumbnail: item.photos?.[0] || raw.photos?.[0] || null,
  };
};

/**
 * Sérialisation pour la vue agent (staff ou admin)
 * Vue publique + description complète, identité déclarant, timestamps, modération.
 */
export const formatAgentView = (doc) => {
  if (!doc) return null;
  const raw = doc.toObject ? doc.toObject() : doc;
  const publicView = formatPublicView(raw);

  const item = raw.item || {};

  return {
    ...publicView,
    description: item.description || raw.description || "",
    distinctiveFeatures:
      item.distinctiveFeatures || raw.distinctiveFeatures || [],
    reportedBy: raw.reportedBy || raw.userId || null,
    storageLocation: raw.storageLocation || null,
    moderation: raw.moderation || { status: "approved" },
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
};

/**
 * Fonction centrale de sérialisation d'une ressource selon le rôle
 */
export const serializeDeclaration = (doc, userRole = "traveler") => {
  if (!doc) return null;
  if (userRole === "admin" || userRole === "staff") {
    return formatAgentView(doc);
  }
  return formatPublicView(doc);
};

export default {
  getVisibilityQueryFilter,
  formatPublicView,
  formatAgentView,
  serializeDeclaration,
};
