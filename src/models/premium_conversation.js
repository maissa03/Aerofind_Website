import mongoose from "mongoose";

const premiumConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      default: "Nouvelle conversation",
      trim: true,
    },

    status: {
      type: String,
      enum: ["active", "archived", "completed"],
      default: "active",
    },

    relatedDeclarationIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Declaration",
      },
    ],

    declarationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Declaration",
    },

    language: {
      type: String,
      default: "fr",
    },

    channel: {
      type: String,
      default: "web",
    },

    currentQuestion: {
      id: { type: String, default: "q1" },
      text: { type: String, default: "Quelle catégorie ?" },
      type: { type: String, default: "single_choice" },
    },

    turns: [
      {
        questionId: { type: String, required: true },
        questionText: { type: String },
        answer: { type: String, required: true },
        clientMessageId: { type: String },
        answeredAt: { type: Date, default: Date.now },
      },
    ],

    consentToUseForMatching: {
      type: Boolean,
      default: false,
    },

    clues: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

premiumConversationSchema.index({
  userId: 1,
  updatedAt: -1,
});

const PremiumConversation = mongoose.model(
  "PremiumConversation",
  premiumConversationSchema,
  "premium_conversations",
);

export default PremiumConversation;
