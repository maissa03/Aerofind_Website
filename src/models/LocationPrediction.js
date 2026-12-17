import mongoose from "mongoose";

const locationPredictionSchema = new mongoose.Schema(
  {
    declarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Declaration",
      required: true,
      index: true,
    },
    signals: {
      lastSeenAt: { type: Date, default: null },
      lastSeenZone: { type: String, default: null },
      route: { type: [String], default: [] },
      answers: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    historyWindowDays: {
      type: Number,
      default: 90,
    },
    zones: [
      {
        zone: { type: String, required: true },
        probability: { type: Number, required: true },
        confidence: { type: String, default: "MEDIUM" },
        explanation: { type: String, default: "" },
      },
    ],
    status: {
      type: String,
      enum: ["generated", "confirmed", "corrected"],
      default: "generated",
    },
    feedback: {
      actualZoneId: { type: String, default: null },
      comment: { type: String, default: "" },
      submittedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  },
);

const LocationPrediction = mongoose.model(
  "LocationPrediction",
  locationPredictionSchema,
);

export default LocationPrediction;
