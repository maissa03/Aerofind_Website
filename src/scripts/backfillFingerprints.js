import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import { indexDeclarationImages } from "../services/search/imageFingerprintService.js";

dotenv.config();

const backfillFingerprints = async () => {
  try {
    console.log("[fingerprints:backfill] Connexion à MongoDB...");
    await connectDB();
    console.log("[fingerprints:backfill] Connecté.");

    // 1. Déclarations (Lost)
    const decls = await Declaration.find({
      $or: [
        { "item.photos": { $exists: true, $not: { $size: 0 } } },
        { photos: { $exists: true, $not: { $size: 0 } } },
      ],
    }).select("_id");

    console.log(
      `[fingerprints:backfill] ${decls.length} déclarations d'objets perdus trouvées avec photos.`,
    );

    let indexedCount = 0;
    for (const d of decls) {
      const ok = await indexDeclarationImages(d._id);
      if (ok) indexedCount++;
    }

    // 2. Objets trouvés (Found)
    const founds = await FoundObject.find({
      $or: [
        { "item.photos": { $exists: true, $not: { $size: 0 } } },
        { photos: { $exists: true, $not: { $size: 0 } } },
      ],
    }).select("_id");

    console.log(
      `[fingerprints:backfill] ${founds.length} objets trouvés trouvés avec photos.`,
    );

    for (const f of founds) {
      const ok = await indexDeclarationImages(f._id);
      if (ok) indexedCount++;
    }

    console.log(
      `[fingerprints:backfill] Indexation terminée avec succès ! (${indexedCount} éléments indexés).`,
    );
  } catch (error) {
    console.error(
      "[fingerprints:backfill] Erreur lors du backfill :",
      error.message,
    );
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log("[fingerprints:backfill] Déconnecté de MongoDB.");
  }
};

backfillFingerprints();
