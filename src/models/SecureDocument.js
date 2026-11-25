import mongoose from "mongoose";

const documentSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  type: { type: String, required: true },
  content: { type: Buffer, required: true, select: false },
  iv: { type: Buffer, required: true, select: false },
  tag: { type: Buffer, required: true, select: false },
  mime: { type: String, required: true }
}, { timestamps: true });

export default mongoose.model("SecureDocument", documentSchema);
