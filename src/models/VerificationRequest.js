import mongoose from "mongoose";

const verificationRequestSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Match",
      required: true,
      index: true,
    },
    declarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Declaration",
      required: true,
    },
    foundObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundObject",
      required: true,
    },
    method: {
      type: String,
      enum: ["secure_questions", "document_upload", "in_person"],
      default: "secure_questions",
    },
    message: {
      type: String,
      default: "",
    },
    questions: [
      {
        questionId: { type: String, required: true },
        text: { type: String, required: true },
        type: { type: String, default: "text" },
      },
    ],
    answers: [
      {
        questionId: { type: String, required: true },
        answer: { type: String, required: true },
        answeredAt: { type: Date, default: Date.now },
      },
    ],
    status: {
      type: String,
      enum: ["requested", "submitted", "approved", "rejected", "expired"],
      default: "requested",
    },
    reviewStatus: {
      type: String,
      enum: ["pending", "staff_review", "approved", "rejected"],
      default: "pending",
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

const VerificationRequest = mongoose.model(
  "VerificationRequest",
  verificationRequestSchema,
);

export default VerificationRequest;
