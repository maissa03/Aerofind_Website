import mongoose from "mongoose";

const caseSchema = new mongoose.Schema(
  {
    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      required: true,
      index: true,
    },

    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Claim",
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: ["open", "approved", "ready_for_pickup", "closed", "cancelled"],
      default: "open",
    },

    pickup: {
      qrTokenHash: {
        type: String,
        select: false,
      },

      expiresAt: {
        type: Date,
      },

      pickedUpAt: {
        type: Date,
      },
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    closedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

const Case = mongoose.model("Case", caseSchema);

export default Case;
