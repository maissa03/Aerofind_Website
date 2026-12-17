import mongoose from "mongoose";

const foundObjectSchema = new mongoose.Schema(
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    item: {
      category: {
        type: String,
        required: true,
        trim: true,
      },
      description: {
        type: String,
        required: true,
        trim: true,
      },
      colors: {
        type: [String],
        default: [],
      },
      distinctiveFeatures: {
        type: [String],
        default: [],
      },
      photos: {
        type: [String],
        default: [],
      },
    },
    foundLocation: {
      airportId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Airport",
      },
      terminal: {
        type: String,
        trim: true,
        default: "",
      },
      zone: {
        type: String,
        trim: true,
        default: "",
      },
    },
    foundAt: {
      type: Date,
      required: true,
    },
    storageLocation: {
      type: {
        type: String,
        enum: ["locker", "office", "other"],
        default: "other",
      },
      code: {
        type: String,
        trim: true,
        default: "",
      },
    },
    deletedAt: { type: Date, default: null },
    isHidden: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["reported", "stored", "claimed", "returned", "cancelled"],
      default: "reported",
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

foundObjectSchema.index({
  "item.description": "text",
  "item.category": "text",
  "item.brand": "text",
});

const FoundObject = mongoose.model("FoundObject", foundObjectSchema);

export default FoundObject;
