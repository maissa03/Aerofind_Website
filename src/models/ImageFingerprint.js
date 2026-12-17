import mongoose from "mongoose";

const imageFingerprintSchema = new mongoose.Schema(
  {
    declarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Declaration",
      default: null,
      index: true,
    },
    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      default: null,
      index: true,
    },
    photoUrl: {
      type: String,
      default: null,
    },
    dHash: {
      type: String,
      required: true, // Empreinte dHash 64 bits hex
    },
    colorHistogram: {
      type: [Number], // Histogramme HSV/RGB 4x4x4 = 64 floats normalisés
      required: true,
    },
    description: {
      type: String,
      default: null, // Description IA de l'image (via GROQ Vision)
    },
  },
  {
    timestamps: true,
  },
);

const ImageFingerprint = mongoose.model(
  "ImageFingerprint",
  imageFingerprintSchema,
);

export default ImageFingerprint;
