import mongoose from "mongoose";

const paymentAttemptSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  checkoutId: { type: String, required: true },
  fingerprint: { type: String, required: true },
  reference: { type: String, required: true, unique: true },
  method: { type: String, enum: ["demo_card", "demo_transfer", "demo_paypal"], required: true },
  status: { type: String, enum: ["approved", "rejected", "pending"], required: true },
  total: { type: Number, required: true },
  orders: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }]
}, { timestamps: true });
paymentAttemptSchema.index({ customer: 1, checkoutId: 1 }, { unique: true });
export default mongoose.model("PaymentAttempt", paymentAttemptSchema);