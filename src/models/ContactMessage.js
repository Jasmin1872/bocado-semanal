import mongoose from "mongoose";

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, default: "", trim: true, lowercase: true, maxlength: 254 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reply: { type: String, default: "", trim: true, maxlength: 2000 },
  replyRead: { type: Boolean, default: false },
  replyHidden: { type: Boolean, default: false },
  status: { type: String, enum: ["pendiente", "resuelto"], default: "pendiente" }
}, { timestamps: true });

export default mongoose.model("ContactMessage", contactSchema);