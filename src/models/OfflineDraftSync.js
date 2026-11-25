import mongoose from "mongoose";
const offlineDraftSyncSchema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  clientId: { type: String, required: true, maxlength: 100 },
  menu: { type: mongoose.Schema.Types.ObjectId, ref: "Menu", required: true },
  fingerprint: { type: String, required: true }
}, { timestamps: true });
offlineDraftSyncSchema.index({ provider: 1, clientId: 1 }, { unique: true });
export default mongoose.model("OfflineDraftSync", offlineDraftSyncSchema);