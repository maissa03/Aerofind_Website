import mongoose from "mongoose";

const storageLocationSchema = new mongoose.Schema(
  {
    airportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Airport",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: ["office", "locker"],
      required: true,
    },

    capacity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "La capacité doit être un entier.",
      },
    },

    isAvailable: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "storage_locations",
  },
);

storageLocationSchema.index({ airportId: 1, name: 1 }, { unique: true });

const StorageLocation = mongoose.model(
  "StorageLocation",
  storageLocationSchema,
);

export default StorageLocation;
