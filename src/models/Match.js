import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    declarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Declaration",
      required: true,
      index: true,
    },
    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      required: true,
      index: true,
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    scoreVersion: {
      type: Number,
      default: 1,
    },
    matchedFeatures: [
      {
        type: String,
        trim: true,
      },
    ],
    status: {
      type: String,
      enum: ["suggested", "confirmed", "rejected", "pending", "accepted"],
      default: "pending",
    },
    signals: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rejectionReason: {
      reasonCode: { type: String, trim: true },
      comment: { type: String, trim: true },
      rejectedAt: { type: Date },
      rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    feedbacks: [
      {
        rating: {
          type: String,
          enum: ["correct", "incorrect", "neutral"],
          required: true,
        },
        reasonCode: { type: String, trim: true },
        comment: { type: String, trim: true },
        submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  },
);

matchSchema.index({ declarationId: 1, foundObjectId: 1 }, { unique: true });
matchSchema.index({ status: 1, score: -1 });

const Match = mongoose.model("Match", matchSchema);

export default Match;
