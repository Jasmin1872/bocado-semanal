import mongoose from "mongoose";
import User from "../models/User.js";
import Provider from "../models/Provider.js";
import SecureDocument from "../models/SecureDocument.js";
import ProviderAdminMessage from "../models/ProviderAdminMessage.js";
import { decrypt, saveDocument, validFile } from "./secureFiles.js";

const docs = { identificacion: "identificacionOficial", constanciaFiscal: "documentosFiscales.constanciaSituacionFiscal", comprobanteDomicilio: "documentosFiscales.comprobanteDomicilio" };
function documentId(profile, type) { return type === "identificacion" ? profile.identificacionOficial : type === "constanciaFiscal" ? profile.documentosFiscales?.constanciaSituacionFiscal : profile.documentosFiscales?.comprobanteDomicilio; }
function safe(profile) {
  return { id: profile._id, status: profile.reviewStatus || "pendiente", submittedAt: profile.submittedAt || profile.createdAt, reviewedAt: profile.reviewedAt, rejectionReason: profile.rejectionReason || "", nombreNegocio: profile.nombreNegocio, razonSocial: profile.razonSocial, descripcionNegocio: profile.descripcionNegocio, rfc: profile.rfc, apellidos: profile.apellidos, telefono: profile.telefono, curp: profile.curp, domicilio: profile.domicilio, user: profile.usuario ? { name: profile.usuario.name, email: profile.usuario.email } : null, documents: Object.fromEntries(Object.keys(docs).map(type => [type, Boolean(documentId(profile, type))])) };
}
export async function admin(req, res, next) {
  try { const user = await User.findById(req.userId).select("role"); if (user?.role !== "admin") return res.status(403).json({ message: "Acceso exclusivo para administradores." }); next(); } catch { res.status(500).json({ message: "No fue posible verificar la cuenta." }); }
}
export async function listApplications(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const filter = req.query.status === "todos" ? {} : req.query.status === "aprobado" ? { reviewStatus: "aprobado" } : req.query.status === "rechazado" ? { reviewStatus: "rechazado" } : req.query.status === "revisadas" ? { reviewStatus: { $in: ["aprobado", "rechazado"] } } : { $or: [{ reviewStatus: "pendiente" }, { reviewStatus: { $exists: false } }] };
    const count = await Provider.countDocuments(filter); const pending = await Provider.countDocuments({ $or: [{ reviewStatus: "pendiente" }, { reviewStatus: { $exists: false } }] });
    const items = await Provider.find(filter).select("nombreNegocio apellidos submittedAt createdAt reviewStatus usuario").populate("usuario", "name").sort({ createdAt: 1 }).skip((page - 1) * 10).limit(10).lean();
    res.set("Cache-Control", "no-store").json({ items: items.map(p => ({ id: p._id, nombreNegocio: p.nombreNegocio, titular: [p.usuario?.name, p.apellidos].filter(Boolean).join(" "), submittedAt: p.submittedAt || p.createdAt, status: p.reviewStatus || "pendiente" })), pending, pages: Math.max(1, Math.ceil(count / 10)) });
  } catch { res.status(500).json({ message: "No fue posible consultar las solicitudes." }); }
}
export async function application(req, res) {
  try { if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Solicitud no encontrada." }); const p = await Provider.findById(req.params.id).populate("usuario", "name email"); if (!p) return res.status(404).json({ message: "Solicitud no encontrada." }); res.set("Cache-Control", "no-store").json({ item: safe(p) }); } catch { res.status(500).json({ message: "No fue posible consultar la solicitud." }); }
}
export async function applicationDocument(req, res) {
  try { if (!mongoose.isValidObjectId(req.params.id) || !docs[req.params.type]) return res.status(404).end(); const p = await Provider.findById(req.params.id); const id = p && documentId(p, req.params.type); if (!id || !mongoose.isValidObjectId(id)) return res.status(404).end(); const doc = await SecureDocument.findOne({ _id: id, provider: p._id, type: req.params.type }).select("+content +iv +tag"); if (!doc) return res.status(404).end(); res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" }); res.type(doc.mime).send(decrypt(doc)); } catch { res.status(500).end(); }
}
export async function decide(req, res) {
  try {
    const status = req.params.decision === "approve" ? "aprobado" : req.params.decision === "reject" ? "rechazado" : "";
    const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
    if (!mongoose.isValidObjectId(req.params.id) || !status || (status === "rechazado" && (reason.length < 10 || reason.length > 1000))) return res.status(400).json({ message: "Indica un motivo de al menos 10 caracteres." });
    if (status === "aprobado") {
      const profile = await Provider.findById(req.params.id);
      if (!profile) return res.status(404).json({ message: "Solicitud no encontrada." });
      for (const type of Object.keys(docs)) {
        const id = documentId(profile, type);
        if (!id || !mongoose.isValidObjectId(id) || !await SecureDocument.exists({ _id: id, provider: profile._id, type })) return res.status(400).json({ message: "Faltan documentos requeridos para validar la cuenta." });
      }
    }
    const now = new Date();
    const item = await Provider.findOneAndUpdate({ _id: req.params.id, $or: [{ reviewStatus: "pendiente" }, { reviewStatus: { $exists: false } }] }, { $set: { reviewStatus: status, reviewedAt: now, reviewedBy: req.userId, rejectionReason: status === "rechazado" ? reason : "", reviewNoticeRead: false }, $push: { reviewHistory: { from: "pendiente", to: status, at: now, admin: req.userId, reason: status === "rechazado" ? reason : "" } } }, { new: true });
    if (!item) return res.status(409).json({ message: "La solicitud ya fue revisada o no está disponible." });
    res.json({ status });
  } catch { res.status(500).json({ message: "No fue posible guardar la decisión." }); }
}
export async function ownStatus(req, res) {
  try { const p = await Provider.findOne({ usuario: req.userId }); if (!p) return res.status(404).json({ message: "Perfil no encontrado." }); res.set("Cache-Control", "no-store").json({ status: p.reviewStatus || "pendiente", reason: p.rejectionReason || "", notice: !p.reviewNoticeRead }); } catch { res.status(500).json({ message: "No fue posible consultar el estado." }); }
}
export async function ownApplication(req, res) {
  try { const p = await Provider.findOne({ usuario: req.userId }).populate("usuario", "name email"); if (!p || p.reviewStatus !== "rechazado") return res.status(403).json({ message: "No hay una solicitud para corregir." }); res.set("Cache-Control", "no-store").json({ item: safe(p) }); } catch { res.status(500).json({ message: "No fue posible consultar tu solicitud." }); }
}
export async function resubmit(req, res) {
  let session;
  try {
    let data; try { data = JSON.parse(req.body.data || "{}"); } catch { return res.status(400).json({ message: "Datos inválidos." }); }
    const fields = ["nombreNegocio", "razonSocial", "descripcionNegocio", "rfc", "apellidos", "telefono"];
    const addressFields = ["calle", "numeroExterior", "colonia", "codigoPostal", "ciudad", "estado"];
    if (fields.some(k => typeof data[k] !== "string" || !data[k].trim()) || !data.domicilio || addressFields.some(k => typeof data.domicilio[k] !== "string" || !data.domicilio[k].trim()) || !/^\d{5}$/.test(data.domicilio.codigoPostal.trim()) || !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(data.rfc.trim().toUpperCase()) || typeof data.name !== "string" || !data.name.trim() || typeof data.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return res.status(400).json({ message: "Revisa los datos obligatorios, el RFC y el código postal." });
    for (const type of Object.keys(docs)) if (req.files?.[type]?.[0] && !validFile(req.files[type][0])) return res.status(400).json({ message: "Revisa el formato y tamaño de los documentos." });
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const p = await Provider.findOne({ usuario: req.userId, reviewStatus: "rechazado" }).session(session); if (!p) throw new Error("conflict");
      for (const type of Object.keys(docs)) if (req.files?.[type]?.[0]) p.set(docs[type], String(await saveDocument(req.files[type][0], p._id, type, session)));
      for (const type of Object.keys(docs)) {
        const id = documentId(p, type);
        if (!id || !mongoose.isValidObjectId(id) || !await SecureDocument.exists({ _id: id, provider: p._id, type }).session(session)) throw new Error("documents");
      }
      for (const k of fields) p[k] = k === "rfc" ? data[k].trim().toUpperCase() : data[k].trim();
      p.domicilio = Object.fromEntries([...addressFields, "numeroInterior"].map(k => [k, typeof data.domicilio[k] === "string" ? data.domicilio[k].trim() : ""]));
      p.reviewStatus = "pendiente"; p.submittedAt = new Date(); p.resubmittedAt = p.submittedAt; p.reviewNoticeRead = true; p.reviewHistory.push({ from: "rechazado", to: "pendiente", at: p.submittedAt });
      await p.save({ session }); await User.updateOne({ _id: req.userId }, { name: data.name.trim(), email: data.email.trim().toLowerCase() }, { session, runValidators: true });
    });
    res.json({ status: "pendiente" });
  } catch (e) { res.status(e.code === 11000 || e.message === "conflict" ? 409 : e.message === "documents" ? 400 : 500).json({ message: e.code === 11000 ? "Ese correo ya está registrado." : e.message === "documents" ? "Adjunta los tres documentos requeridos." : "No fue posible reenviar la solicitud." }); } finally { if (session) await session.endSession(); }
}
export async function readReviewNotice(req, res) {
  try { await Provider.updateOne({ usuario: req.userId }, { reviewNoticeRead: true }); res.json({ ok: true }); } catch { res.status(500).json({ message: "No fue posible actualizar el aviso." }); }
}
export async function sendProviderMessage(req, res) {
  try {
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!mongoose.isValidObjectId(req.params.id) || !message || message.length > 2000) return res.status(400).json({ message: "Escribe un mensaje de hasta 2000 caracteres." });
    const provider = await Provider.findById(req.params.id).select("usuario");
    if (!provider || !provider.usuario) return res.status(404).json({ message: "Proveedor no encontrado." });
    await ProviderAdminMessage.create({ provider: provider._id, admin: req.userId, message });
    res.status(201).json({ message: "Mensaje enviado al proveedor." });
  } catch { res.status(500).json({ message: "No fue posible enviar el mensaje." }); }
}
export async function providerAdminMessages(req, res) {
  try {
    const provider = await Provider.findOne({ usuario: req.userId }).select("_id");
    if (!provider) return res.status(403).json({ message: "Acceso exclusivo para proveedores." });
    const items = await ProviderAdminMessage.find({ provider: provider._id, read: false }).select("message createdAt").sort({ createdAt: -1, _id: -1 }).limit(100).lean();
    res.set("Cache-Control", "no-store").json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar los mensajes." }); }
}
export async function readAdminMessage(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Mensaje no encontrado." });
    const provider = await Provider.findOne({ usuario: req.userId }).select("_id");
    if (!provider) return res.status(403).json({ message: "Acceso exclusivo para proveedores." });
    const item = await ProviderAdminMessage.findOneAndUpdate({ _id: req.params.id, provider: provider._id }, { read: true });
    if (!item) return res.status(404).json({ message: "Mensaje no encontrado." });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible actualizar el mensaje." }); }
}
