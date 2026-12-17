import mongoose from "mongoose";

const airportSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    city: {
      type: String,
      trim: true,
      default: "",
    },
    country: {
      type: String,
      trim: true,
      default: "",
    },
    timezone: {
      type: String,
      trim: true,
      default: "UTC",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    terminals: [
      {
        type: String,
        trim: true,
      },
    ],
    zones: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  {
    timestamps: true,
  },
);

airportSchema.index({ isActive: 1, country: 1 });

const Airport = mongoose.model("Airport", airportSchema);

export default Airport;
