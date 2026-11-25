import mongoose from "mongoose";

const menuSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  week: { type: String, required: true, trim: true },
  status: { type: String, enum: ["borrador", "publicado"], default: "publicado" },
  startDate: { type: String },
  endDate: { type: String },
  price: { type: Number, min: 0 },
  dishes: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Dish" }],
    validate: {
      validator: (items) => items.length <= 5,
      message: "El menú puede contener como máximo 5 platillos"
    }
  }
}, { timestamps: true });

export default mongoose.model("Menu", menuSchema);
