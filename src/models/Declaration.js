import mongoose from "mongoose";

const declarationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["lost"],
      default: "lost",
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
      brand: {
        type: String,
        trim: true,
        default: "",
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
    location: {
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
    flightNumber: {
      type: String,
      trim: true,
      default: "",
    },
    lostAt: {
      type: Date,
      required: true,
    },
    deletedAt: { type: Date, default: null },
    isHidden: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["open", "matching", "resolved", "closed", "cancelled"],
      default: "open",
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);
declarationSchema.index({
  "item.description": "text",
  "item.category": "text",
  "item.brand": "text",
});

const Declaration = mongoose.model("Declaration", declarationSchema);

export default Declaration;
