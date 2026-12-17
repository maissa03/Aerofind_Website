import mongoose from "mongoose";

const zoneSchema = new mongoose.Schema(
  {
    airportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Airport",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: [
        "TERMINAL",
        "GATE",
        "BAGGAGE_CLAIM",
        "SECURITY",
        "CHECKIN",
        "SHOP",
        "OTHER",
      ],
      required: true,
      default: "OTHER",
    },
    parentZoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Zone",
      default: null,
    },
    location: {
      type: {
        type: String,
        enum: ["Point", "Polygon"],
        default: "Point",
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed,
        default: [0, 0], // [longitude, latitude]
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// Index géospatial pour les requêtes nearby (Binôme 2)
zoneSchema.index({ location: "2dsphere" });
zoneSchema.index({ airportId: 1, type: 1 });
zoneSchema.index({ airportId: 1, isActive: 1 });

const Zone = mongoose.model("Zone", zoneSchema);

export default Zone;
