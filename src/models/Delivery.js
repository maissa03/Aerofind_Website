import mongoose from "mongoose";

const deliverySchema = new mongoose.Schema(
  {
    caseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Case",
      required: true,
    },

    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    address: {
      line: {
        type: String,
        required: true,
        trim: true,
      },
      city: {
        type: String,
        required: true,
        trim: true,
      },
      postalCode: {
        type: String,
        required: true,
        trim: true,
      },
    },

    fee: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: [
        "requested",
        "scheduled",
        "in_transit",
        "delivered",
        "failed",
        "cancelled",
      ],
      default: "requested",
      required: true,
    },

    scheduledAt: {
      type: Date,
      default: null,
      validate: {
        validator: function (value) {
          if (value == null) return true;

          // La date future sera vérifiée lors de la planification.
          return value instanceof Date && !Number.isNaN(value.getTime());
        },
        message: "La date de planification est invalide.",
      },
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "deliveries",
  },
);

deliverySchema.index({ caseId: 1 });

deliverySchema.index({ status: 1, createdAt: -1 });

const Delivery = mongoose.model("Delivery", deliverySchema);

export default Delivery;
