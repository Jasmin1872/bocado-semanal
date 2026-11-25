import ContactMessage from "../models/ContactMessage.js";
import User from "../models/User.js";
import mongoose from "mongoose";

export async function sendContact(req, res) {
  try {
    const { name, message } = req.body || {};
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
        typeof message !== "string" || !message.trim() || message.trim().length > 2000) {
      return res.status(400).json({ message: "Revisa tu nombre y mensaje." });
    }
    await ContactMessage.create({ name: name.trim(), message: message.trim(), user: req.userId || null });
    res.status(201).json({ message: "Mensaje enviado correctamente." });
  } catch { res.status(500).json({ message: "No fue posible enviar el mensaje." }); }
}

export async function listContacts(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || user.role !== "admin") return res.status(403).json({ message: "Acceso exclusivo para administración." });
    const page = Number(req.query.page || 1);
    if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({ message: "Página inválida." });
    const status = req.query.status === "resuelto" ? "resuelto" : "pendiente";
    const filter = status === "resuelto" ? { status: "resuelto" } : { status: { $ne: "resuelto" } };
    const total = await ContactMessage.countDocuments(filter);
    const pending = await ContactMessage.countDocuments({ status: { $ne: "resuelto" } });
    const pages = Math.max(1, Math.ceil(total / 20));
    const currentPage = Math.min(page, pages);
    const items = await ContactMessage.find(filter).sort({ createdAt: -1, _id: -1 }).skip((currentPage - 1) * 20).limit(20).lean();
    res.json({ items, page: currentPage, pages, total, pending });
  } catch { res.status(500).json({ message: "No fue posible consultar los mensajes." }); }
}
async function isAdmin(userId) {
  const user = await User.findById(userId).select("role");
  return user?.role === "admin";
}

export async function replyContact(req, res) {
  try {
    if (!await isAdmin(req.userId)) return res.status(403).json({ message: "Acceso exclusivo para administración." });
    const reply = req.body?.reply;
    if (!mongoose.isValidObjectId(req.params.id) || typeof reply !== "string" || !reply.trim() || reply.trim().length > 2000) return res.status(400).json({ message: "Escribe una respuesta válida." });
    const item = await ContactMessage.findByIdAndUpdate(req.params.id, { reply: reply.trim(), replyRead: false, replyHidden: false }, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ message: "Mensaje no encontrado." });
    res.json({ item });
  } catch { res.status(500).json({ message: "No fue posible guardar la respuesta." }); }
}

export async function resolveContact(req, res) {
  try {
    if (!await isAdmin(req.userId)) return res.status(403).json({ message: "Acceso exclusivo para administración." });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Mensaje inválido." });
    const item = await ContactMessage.findByIdAndUpdate(req.params.id, { status: "resuelto" }, { new: true });
    if (!item) return res.status(404).json({ message: "Mensaje no encontrado." });
    res.json({ item });
  } catch { res.status(500).json({ message: "No fue posible actualizar el mensaje." }); }
}

export async function myContactReplies(req, res) {
  try {
    const items = await ContactMessage.find({ user: req.userId, reply: { $ne: "" } }).select("message reply replyRead replyHidden status createdAt updatedAt").sort({ updatedAt: -1 });
    res.json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar las respuestas." }); }
}

export async function hideContactReply(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.reply !== "string" || !req.body.reply) return res.status(400).json({ message: "Notificación inválida." });
    const item = await ContactMessage.findOneAndUpdate({ _id: req.params.id, user: req.userId, reply: req.body.reply }, { replyRead: true, replyHidden: true }, { new: true });
    if (!item) return res.status(404).json({ message: "Notificación no encontrada o actualizada." });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible eliminar la notificación." }); }
}

export async function readContactReply(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.reply !== "string") return res.status(400).json({ message: "Respuesta inválida." });
    const item = await ContactMessage.findOneAndUpdate({ _id: req.params.id, user: req.userId, reply: req.body.reply }, { replyRead: true }, { new: true });
    if (!item) return res.status(404).json({ message: "Respuesta no encontrada o actualizada." });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible actualizar la notificación." }); }
}