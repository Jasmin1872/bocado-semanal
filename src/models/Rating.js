import mongoose from "mongoose";

const ratingSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  providerRead: { type: Boolean, default: false }
}, { timestamps: true });

ratingSchema.index({ provider: 1, customer: 1 }, { unique: true });

export default mongoose.model("Rating", ratingSchema);
