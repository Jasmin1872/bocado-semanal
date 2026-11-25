import mongoose from "mongoose";

const requestSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  dish: { type: mongoose.Schema.Types.ObjectId, ref: "Dish", required: true },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  clientId: { type: String, maxlength: 100 },
  reply: { type: String, default: "", trim: true, maxlength: 1000 },
  replyRead: { type: Boolean, default: false },
  replyHidden: { type: Boolean, default: false },
  providerRead: { type: Boolean, default: false },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null }
}, { timestamps: true });

requestSchema.index({ customer: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: "string" } } });

export default mongoose.model("Request", requestSchema);
