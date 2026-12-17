import mongoose from "mongoose";

const searchLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    query: {
      type: String,
      trim: true,
      default: "",
    },
    text: {
      type: String,
      trim: true,
      default: "",
    },
    filters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    searchedAt: {
      type: Date,
      default: Date.now,
      expires: "90d", // TTL index 90 jours
    },
  },
  {
    timestamps: true,
  },
);

searchLogSchema.index({ userId: 1, searchedAt: -1 });
searchLogSchema.index({ userId: 1, query: 1 }, { unique: true, sparse: true });
searchLogSchema.index({ userId: 1, text: 1 }, { unique: true, sparse: true });

const SearchLog = mongoose.model("SearchLog", searchLogSchema);

export default SearchLog;
