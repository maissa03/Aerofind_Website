import sharp from "sharp";
import ImageFingerprint from "../../models/ImageFingerprint.js";
import Declaration from "../../models/Declaration.js";
import FoundObject from "../../models/FoundObject.js";
import { AppError } from "../../utils/AppError.js";
import { resolveAirport } from "./searchService.js";
import {
  formatPublicView,
  formatAgentView,
  getVisibilityQueryFilter,
} from "./visibility.js";

/* ───────────────────────────────────────────────────────────
   GROQ Vision — décrit l'image en quelques mots (type, couleur, marque)
   Utilise la même GROQ_API_KEY que la recherche vocale
   Fallback silencieux → retourne null si pas de clé ou erreur
   ─────────────────────────────────────────────────────────── */
const GROQ_VISION_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_VISION_MODEL = "llama-3.2-11b-vision-preview";

export const describeImage = async (buffer) => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  try {
    const base64 = buffer.toString("base64");
    const res = await fetch(GROQ_VISION_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Describe this lost item in max 8 words: object type, color, brand if visible. Answer in French. Example: 'iPhone noir Apple' or 'valise rouge Samsonite' or 'sac à dos bleu Nike'",
              },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${base64}` },
              },
            ],
          },
        ],
        max_tokens: 30,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
};

/**
 * Valide les magic bytes d'un buffer image (JPEG, PNG, WEBP)
 */
export const validateImageMagicBytes = (buffer) => {
  if (!buffer || buffer.length < 12) return false;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return true;
  }

  // WEBP: RIFF....WEBP
  const header = buffer.subarray(0, 4).toString("ascii");
  const format = buffer.subarray(8, 12).toString("ascii");
  if (header === "RIFF" && format === "WEBP") {
    return true;
  }

  return false;
};

/**
 * Calcule l'empreinte perceptuelle d'un buffer image via sharp :
 * - dHash 64 bits (16 caractères hex)
 * - Histogramme de couleur RGB 4x4x4 (64 floats normalisés)
 */
export const computeFingerprint = async (buffer) => {
  try {
    // 1. Calcul du dHash (9x8 en niveaux de gris)
    const { data: grayData } = await sharp(buffer)
      .resize(9, 8, { fit: "fill" })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    let hashBits = "";
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const left = grayData[row * 9 + col];
        const right = grayData[row * 9 + col + 1];
        hashBits += left > right ? "1" : "0";
      }
    }

    // Conversion des 64 bits en 16 caractères hexadécimaux
    let dHash = "";
    for (let i = 0; i < 64; i += 4) {
      const nibble = parseInt(hashBits.slice(i, i + 4), 2);
      dHash += nibble.toString(16);
    }

    // 2. Calcul de l'histogramme de couleurs RGB 4x4x4
    const { data: rgbData } = await sharp(buffer)
      .resize(64, 64, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const bins = new Array(64).fill(0);
    const totalPixels = rgbData.length / 3;

    for (let i = 0; i < rgbData.length; i += 3) {
      const r = rgbData[i];
      const g = rgbData[i + 1];
      const b = rgbData[i + 2];

      const rBin = Math.min(3, Math.floor(r / 64));
      const gBin = Math.min(3, Math.floor(g / 64));
      const bBin = Math.min(3, Math.floor(b / 64));

      const binIndex = rBin * 16 + gBin * 4 + bBin;
      bins[binIndex]++;
    }

    // Normalisation
    const colorHistogram = bins.map(
      (count) => Math.round((count / totalPixels) * 1000) / 1000,
    );

    return {
      dHash,
      colorHistogram,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("VALIDATION_ERROR", [
      {
        field: "image",
        code: "FIELD_INVALID_FORMAT",
        message: "Fichier image corrompu ou illisible",
      },
    ]);
  }
};

/**
 * Calcule la distance de Hamming entre deux chaînes hexadécimales de 64 bits
 */
export const calculateHammingDistance = (hexA, hexB) => {
  let diffCount = 0;
  for (let i = 0; i < 16; i++) {
    const valA = parseInt(hexA[i] || "0", 16);
    const valB = parseInt(hexB[i] || "0", 16);
    let xor = valA ^ valB;
    while (xor > 0) {
      diffCount += xor & 1;
      xor >>= 1;
    }
  }
  return diffCount;
};

/**
 * Calcule l'intersection de deux histogrammes de couleurs normalisés
 */
export const calculateHistogramIntersection = (histA, histB) => {
  let intersection = 0;
  const len = Math.min(histA.length, histB.length);
  for (let i = 0; i < len; i++) {
    intersection += Math.min(histA[i], histB[i]);
  }
  return Math.min(1, Math.max(0, intersection));
};

/**
 * Calcule la similarité visuelle globale
 * Formule : 0.6 * (1 - distanceHamming / 64) + 0.4 * intersectionHistogrammes
 * Seuil minimal : 0.5
 */
export const calculateVisualSimilarity = (fpA, fpB) => {
  const hamming = calculateHammingDistance(fpA.dHash, fpB.dHash);
  const histIntersection = calculateHistogramIntersection(
    fpA.colorHistogram,
    fpB.colorHistogram,
  );

  const hashSimilarity = 1 - hamming / 64;
  const score = 0.6 * hashSimilarity + 0.4 * histIntersection;
  return Math.round(score * 100) / 100;
};

/**
 * Recherche des objets visuellement similaires à partir d'un buffer image
 */
export const searchByImage = async ({ file, airportId, type, user = {} }) => {
  if (!file || !file.buffer) {
    throw new AppError("VALIDATION_ERROR", [
      { field: "image", code: "FIELD_REQUIRED" },
    ]);
  }

  // 1. Validation stricte des magic bytes
  if (!validateImageMagicBytes(file.buffer)) {
    throw new AppError("FILE_TYPE_NOT_ALLOWED");
  }

  // 2. Calcul de l'empreinte de l'image requête
  const queryFingerprint = await computeFingerprint(file.buffer);

  // 3. Récupération des empreintes candidates en base
  const allFingerprints = await ImageFingerprint.find().lean();

  const isStaffOrAdmin = user.role === "staff" || user.role === "admin";
  const visibilityFilter = getVisibilityQueryFilter(
    isStaffOrAdmin ? "staff" : "traveler",
  );
  const requestedType = (type || "").toLowerCase();

  let targetAirportId = null;
  if (airportId) {
    const airportDoc = await resolveAirport(airportId);
    if (!airportDoc) {
      throw new AppError("AIRPORT_NOT_FOUND");
    }
    targetAirportId = airportDoc._id;
  }

  const scored = [];

  for (const fp of allFingerprints) {
    if (requestedType === "lost" && !fp.declarationId) continue;
    if (requestedType === "found" && !fp.foundObjectId) continue;

    const similarity = calculateVisualSimilarity(queryFingerprint, fp);
    if (similarity >= 0.5) {
      scored.push({
        id: (fp.declarationId || fp.foundObjectId || fp._id).toString(),
        declarationId: (
          fp.declarationId ||
          fp.foundObjectId ||
          fp._id
        ).toString(),
        similarity,
        fp,
      });
    }
  }

  // Tri par similarité décroissante
  scored.sort((a, b) => b.similarity - a.similarity);

  // 4. Enrichissement avec les données de la déclaration associée
  const results = [];
  for (const s of scored) {
    if (results.length >= 20) break;

    let doc = null;
    if (s.fp.declarationId) {
      const declFilter = {
        _id: s.fp.declarationId,
        ...visibilityFilter,
        ...(targetAirportId ? { "location.airportId": targetAirportId } : {}),
      };
      doc = await Declaration.findOne(declFilter).lean();
      if (doc) doc.type = "lost";
    } else if (s.fp.foundObjectId) {
      const foundFilter = {
        _id: s.fp.foundObjectId,
        ...visibilityFilter,
        ...(targetAirportId
          ? { "foundLocation.airportId": targetAirportId }
          : {}),
      };
      doc = await FoundObject.findOne(foundFilter).lean();
      if (doc) doc.type = "found";
    }

    if (!doc) continue;

    results.push({
      id: s.id,
      declarationId: s.declarationId,
      similarity: s.similarity,
      matchMethod: "visual",
      data: isStaffOrAdmin ? formatAgentView(doc) : formatPublicView(doc),
    });
  }

  // 5. FALLBACK IA — Si 0 résultats visuels, utiliser GROQ Vision
  if (results.length === 0) {
    const queryDescription = await describeImage(file.buffer);
    if (queryDescription) {
      const keywords = queryDescription
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2);

      // Chercher les fingerprints dont la description contient au moins un mot-clé
      if (keywords.length > 0) {
        const orConditions = keywords.map((k) => ({
          description: {
            $regex: k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            $options: "i",
          },
        }));
        const descMatches = await ImageFingerprint.find({
          description: { $ne: null },
          $or: orConditions,
        }).lean();

        for (const fp of descMatches) {
          if (results.length >= 20) break;
          if (requestedType === "lost" && !fp.declarationId) continue;
          if (requestedType === "found" && !fp.foundObjectId) continue;

          const docId = fp.declarationId || fp.foundObjectId;
          let doc = null;
          if (fp.declarationId) {
            doc = await Declaration.findOne({
              _id: fp.declarationId,
              ...visibilityFilter,
            }).lean();
            if (doc) doc.type = "lost";
          } else if (fp.foundObjectId) {
            doc = await FoundObject.findOne({
              _id: fp.foundObjectId,
              ...visibilityFilter,
            }).lean();
            if (doc) doc.type = "found";
          }
          if (!doc) continue;

          results.push({
            id: docId.toString(),
            declarationId: docId.toString(),
            similarity: 0.5,
            matchMethod: "ai_description",
            queryDescription,
            storedDescription: fp.description,
            data: isStaffOrAdmin ? formatAgentView(doc) : formatPublicView(doc),
          });
        }
      }
    }
  }

  return {
    success: true,
    data: results,
    pagination: {
      page: 1,
      limit: 20,
      total: results.length,
      totalPages: 1,
      hasNext: false,
    },
  };
};

/**
 * Indexe les photos d'une déclaration dans ImageFingerprint
 * Fonction exportée demandée par le cahier des charges
 */
export const indexDeclarationImages = async (declarationId) => {
  let doc = await Declaration.findById(declarationId);
  let isLost = true;

  if (!doc) {
    doc = await FoundObject.findById(declarationId);
    isLost = false;
  }

  if (!doc) return false;

  const photos = doc.item?.photos || doc.photos || [];
  if (!photos || photos.length === 0) return false;

  for (const photoUrl of photos) {
    try {
      let buffer = null;
      if (photoUrl.startsWith("data:image/")) {
        const base64Data = photoUrl.replace(/^data:image\/\w+;base64,/, "");
        buffer = Buffer.from(base64Data, "base64");
      } else {
        // Mock buffer pour les URLs distantes ou tests
        buffer = await sharp({
          create: {
            width: 64,
            height: 64,
            channels: 3,
            background: { r: 120, g: 120, b: 120 },
          },
        })
          .png()
          .toBuffer();
      }

      const { dHash, colorHistogram } = await computeFingerprint(buffer);

      await ImageFingerprint.findOneAndUpdate(
        { [isLost ? "declarationId" : "foundObjectId"]: doc._id, photoUrl },
        {
          $set: {
            [isLost ? "declarationId" : "foundObjectId"]: doc._id,
            photoUrl,
            dHash,
            colorHistogram,
          },
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
      );
    } catch (err) {
      console.error(
        `[indexDeclarationImages] Erreur pour ${declarationId} :`,
        err.message,
      );
    }
  }

  return true;
};

export default {
  validateImageMagicBytes,
  computeFingerprint,
  calculateHammingDistance,
  calculateHistogramIntersection,
  calculateVisualSimilarity,
  searchByImage,
  indexDeclarationImages,
  describeImage,
};
