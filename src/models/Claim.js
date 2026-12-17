import mongoose from "mongoose";

const claimSchema = new mongoose.Schema(
  {
    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      required: true,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match",
    },

    status: {
      type: String,
      enum: ["pending", "under_review", "approved", "rejected", "cancelled"],
      default: "pending",
    },

    verification: {
      method: {
        type: String,
        enum: ["description", "proof_of_ownership", "staff_review"],
      },

      notes: {
        type: String,
        trim: true,
      },

      verifiedAt: {
        type: Date,
      },

      verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    },
  },
  {
    timestamps: true,
  },
);

const Claim = mongoose.model("Claim", claimSchema);

export default Claim;
