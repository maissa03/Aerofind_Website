import mongoose from "mongoose";

const settingSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "platform",
      enum: ["platform"],
    },

    retentionDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isInteger,
        message: "retentionDays doit être un entier.",
      },
    },

    matchingThreshold: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },

    bonusMaxAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    restitutionDeliveryFees: {
      amount: {
        type: Number,
        required: true,
        min: 0,
      },
      currency: {
        type: String,
        required: true,
        uppercase: true,
        match: /^[A-Z]{3}$/,
      },
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
    collection: "settings",
  },
);

const Setting = mongoose.model("Setting", settingSchema);

export default Setting;
