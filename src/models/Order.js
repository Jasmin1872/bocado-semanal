import mongoose from "mongoose";

// Estructura inicial para consultar pedidos de un proveedor.
const orderSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  items: [{
    dish: { type: mongoose.Schema.Types.ObjectId, ref: "Dish", required: true },
    quantity: { type: Number, required: true, min: 1 },
    name: { type: String },
    price: { type: Number, min: 0 },
    comment: { type: String, default: "", trim: true, maxlength: 1000 },
    reply: { type: String, default: "", trim: true, maxlength: 1000 },
    request: { type: mongoose.Schema.Types.ObjectId, ref: "Request" }
  }],
  menuBundles: [{ menu: { type: mongoose.Schema.Types.ObjectId, ref: "Menu" }, week: String, price: Number, quantity: Number }],
  providerRead: { type: Boolean, default: false },
  customerStatusUnread: { type: Boolean, default: false },
  status: { type: String, required: true },
  total: { type: Number, min: 0 },
  payment: { type: String, default: "simulado" },
  paymentMethod: { type: String, enum: ["demo_card", "demo_transfer", "demo_paypal"] },
  paymentStatus: { type: String, enum: ["approved"] },
  paymentReference: { type: String },
  paidAt: { type: Date }
}, { timestamps: true });

export default mongoose.model("Order", orderSchema);
