import mongoose from "mongoose";

const bonusSchema = new mongoose.Schema(
  {
    caseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Case",
      required: true,
      unique: true,
    },

    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: [Number.MIN_VALUE, "Le montant du bonus doit être positif."],
    },

    status: {
      type: String,
      enum: ["granted", "cancelled"],
      default: "granted",
      required: true,
    },

    grantedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "bonuses",
  },
);

bonusSchema.index({ userId: 1, status: 1, createdAt: -1 });

const Bonus = mongoose.model("Bonus", bonusSchema);

export default Bonus;
