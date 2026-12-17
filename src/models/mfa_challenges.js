import mongoose from "mongoose";

const mfaChallengeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    challengeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    codeHash: {
      type: String,
      required: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    used: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Supprime automatiquement les défis expirés, avec un délai possible.
mfaChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const MfaChallenge = mongoose.model(
  "MfaChallenge",
  mfaChallengeSchema,
  "mfa_challenges",
);

export default MfaChallenge;
