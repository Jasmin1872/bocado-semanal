import mongoose from "mongoose";

const dishSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "", trim: true },
  ingredients: { type: String, default: "", trim: true },
  price: { type: Number, required: true, min: 0 },
  available: { type: Boolean, default: true },
  usedInMenu: { type: Boolean, default: false },
  photo: { type: mongoose.Schema.Types.ObjectId, ref: "SecureDocument" }
}, { timestamps: true });

export default mongoose.model("Dish", dishSchema);
