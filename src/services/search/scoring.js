/**
 * Algorithme de scoring unique pour la recherche et le matching d'AeroFind.
 *
 * Pondération :
 * - Catégorie : 0.35
 * - Couleur : 0.15
 * - Marque : 0.15
 * - Lieu (zone ou aéroport) : 0.15
 * - Proximité de date : 0.10
 * - Texte (titre / description) : 0.10
 *
 * Échelle : 0..1 (arrondi à 2 décimales)
 * Seuil minimal : 0.2
 * Confiance : HIGH >= 0.7, MEDIUM >= 0.4, sinon LOW
 */

export const calculateMatchScore = (lostItem = {}, foundItem = {}) => {
  let score = 0;
  const matchedSignals = [];
  const signals = {};

  // 1. Catégorie (Poids: 0.35)
  const lostCat = lostItem.category || lostItem.item?.category;
  const foundCat = foundItem.category || foundItem.item?.category;
  if (lostCat && foundCat && lostCat.toLowerCase() === foundCat.toLowerCase()) {
    score += 0.35;
    matchedSignals.push("category");
    signals.category = 1;
  } else {
    signals.category = 0;
  }

  // 2. Couleur (Poids: 0.15)
  const lostColors = lostItem.colors || lostItem.item?.colors || [];
  const foundColors = foundItem.colors || foundItem.item?.colors || [];
  const normalizedLostColors = lostColors.map((c) => c.toLowerCase());
  const normalizedFoundColors = foundColors.map((c) => c.toLowerCase());

  const hasCommonColor = normalizedLostColors.some((c) =>
    normalizedFoundColors.includes(c),
  );
  if (hasCommonColor) {
    score += 0.15;
    matchedSignals.push("color");
    signals.color = 1;
  } else {
    signals.color = 0;
  }

  // 3. Marque (Poids: 0.15)
  const lostBrand = lostItem.brand || lostItem.item?.brand;
  const foundBrand = foundItem.brand || foundItem.item?.brand;
  if (
    lostBrand &&
    foundBrand &&
    lostBrand.trim().toLowerCase() === foundBrand.trim().toLowerCase()
  ) {
    score += 0.15;
    matchedSignals.push("brand");
    signals.brand = 1;
  } else {
    signals.brand = 0;
  }

  // 4. Lieu : aéroport ou zone (Poids: 0.15)
  const lostLoc = lostItem.location || {};
  const foundLoc = foundItem.foundLocation || foundItem.location || {};

  const lostAirport = (lostLoc.airportId || lostItem.airportId || "")
    .toString()
    .toUpperCase();
  const foundAirport = (foundLoc.airportId || foundItem.airportId || "")
    .toString()
    .toUpperCase();

  const lostZone = (lostLoc.zone || "").toString().toLowerCase();
  const foundZone = (foundLoc.zone || "").toString().toLowerCase();

  if (lostAirport && foundAirport && lostAirport === foundAirport) {
    if (lostZone && foundZone && lostZone === foundZone) {
      score += 0.15; // Même aéroport et même zone
      matchedSignals.push("zone");
      signals.location = 1;
    } else {
      score += 0.1; // Même aéroport, zone différente ou indéterminée
      matchedSignals.push("airport");
      signals.location = 0.67;
    }
  } else {
    signals.location = 0;
  }

  // 5. Proximité de date (Poids: 0.10)
  const lostDate = new Date(lostItem.lostAt || lostItem.date || 0);
  const foundDate = new Date(foundItem.foundAt || foundItem.date || 0);

  if (
    !isNaN(lostDate.getTime()) &&
    !isNaN(foundDate.getTime()) &&
    lostDate.getTime() > 0 &&
    foundDate.getTime() > 0
  ) {
    const diffDays =
      Math.abs(foundDate.getTime() - lostDate.getTime()) /
      (1000 * 60 * 60 * 24);
    if (diffDays <= 1) {
      score += 0.1;
      matchedSignals.push("date");
      signals.date = 1;
    } else if (diffDays <= 3) {
      score += 0.07;
      matchedSignals.push("date");
      signals.date = 0.7;
    } else if (diffDays <= 7) {
      score += 0.04;
      matchedSignals.push("date");
      signals.date = 0.4;
    } else {
      signals.date = 0;
    }
  } else {
    signals.date = 0;
  }

  // 6. Texte (Poids: 0.10)
  const lostDesc = (
    lostItem.item?.description ||
    lostItem.description ||
    ""
  ).toLowerCase();
  const foundDesc = (
    foundItem.item?.description ||
    foundItem.description ||
    ""
  ).toLowerCase();

  if (lostDesc && foundDesc) {
    const lostWords = lostDesc.split(/\s+/).filter((w) => w.length >= 3);
    const commonWords = lostWords.filter((w) => foundDesc.includes(w));
    if (commonWords.length >= 2) {
      score += 0.1;
      matchedSignals.push("text");
      signals.text = 1;
    } else if (commonWords.length === 1) {
      score += 0.05;
      matchedSignals.push("text");
      signals.text = 0.5;
    } else {
      signals.text = 0;
    }
  } else {
    signals.text = 0;
  }

  // Arrondi à 2 décimales
  const finalScore = Math.round(score * 100) / 100;

  // Calcul du niveau de confiance
  let confidence = "LOW";
  if (finalScore >= 0.7) {
    confidence = "HIGH";
  } else if (finalScore >= 0.4) {
    confidence = "MEDIUM";
  }

  return {
    score: finalScore,
    scoreHundred: Math.round(finalScore * 100), // Pour compatibilité avec Match.js (0..100)
    confidence,
    isMatch: finalScore >= 0.2,
    matchedSignals,
    signals,
  };
};

export default {
  calculateMatchScore,
};
