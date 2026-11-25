import mongoose from "mongoose";
import User from "../models/User.js";
import Provider from "../models/Provider.js";
import Dish from "../models/Dish.js";
import Menu from "../models/Menu.js";
import Request from "../models/Request.js";
import Order from "../models/Order.js";
import { currentMenus } from "./menuDates.js";

async function deleteExpiredRequests(filter) {
  await Request.deleteMany({ ...filter, order: null, reply: "", createdAt: { $lte: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
}

export async function createRequest(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || !["cliente", "proveedor"].includes(user.role)) return res.status(403).json({ message: "Inicia sesión para enviar una petición" });
    const { dishId, message, clientId } = req.body;
    if (clientId !== undefined && (typeof clientId !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(clientId))) return res.status(400).json({ message: "Identificador de petición inválido" });
    if (clientId) { const previous = await Request.findOne({ customer: req.userId, clientId }); if (previous) return res.json({ item: previous }); }
    if (!mongoose.isValidObjectId(dishId) || typeof message !== "string" || !message.trim() || message.trim().length > 1000) return res.status(400).json({ message: "Escribe una petición válida de hasta 1000 caracteres" });
    const dish = await Dish.findOne({ _id: dishId, available: true });
    if (!dish || !await Provider.exists({ _id: dish.provider, reviewStatus: "aprobado" }) || !await Menu.exists({ ...currentMenus(), provider: dish.provider, dishes: dish._id })) return res.status(404).json({ message: "Platillo no disponible" });
    let item;
    if (clientId) {
      await Request.init();
      try { item = await Request.create({ provider: dish.provider, customer: req.userId, dish: dish._id, message: message.trim(), clientId }); }
      catch (error) { if (error?.code !== 11000) throw error; item = await Request.findOne({ customer: req.userId, clientId }); if (!item) throw error; }
    } else item = await Request.create({ provider: dish.provider, customer: req.userId, dish: dish._id, message: message.trim() });
    res.status(201).json({ item });
  } catch { res.status(500).json({ message: "No fue posible guardar la petición" }); }
}

export async function customerRequests(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || !["cliente", "proveedor"].includes(user.role)) return res.status(403).json({ message: "Inicia sesión para consultar tus peticiones" });
    await deleteExpiredRequests({ customer: req.userId });
    const items = await Request.find({ customer: req.userId }).populate("provider", "nombreNegocio").populate("dish", "name").sort({ createdAt: -1 });
    res.json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar las peticiones" }); }
}

export async function deletePendingRequestByClientId(req, res) {
  try {
    const clientId = req.params.clientId;
    if (typeof clientId !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(clientId)) return res.status(400).json({ message: "Petición inválida" });
    const linked = await Request.exists({ clientId, customer: req.userId, order: { $ne: null } });
    if (linked) return res.status(409).json({ message: "La petición ya pertenece a un pedido." });
    await Request.deleteOne({ clientId, customer: req.userId, order: null });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible eliminar la petición" }); }
}

export async function deletePendingRequest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Petición inválida" });
    const item = await Request.findOneAndDelete({ _id: req.params.id, customer: req.userId, order: null });
    if (!item) {
      const linked = await Request.exists({ _id: req.params.id, customer: req.userId, order: { $ne: null } });
      if (linked) return res.status(409).json({ message: "La petición ya pertenece a un pedido." });
    }
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible eliminar la petición" }); }
}
export async function providerRequests(req, res) {
  try {
    await deleteExpiredRequests({ provider: req.providerId });
    const items = await Request.find({ provider: req.providerId }).populate("customer", "name").populate("dish", "name").sort({ createdAt: -1 });
    res.json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar las peticiones" }); }
}

export async function replyRequest(req, res) {
  try {
    const { reply } = req.body;
    if (!mongoose.isValidObjectId(req.params.id) || typeof reply !== "string" || !reply.trim() || reply.trim().length > 1000) return res.status(400).json({ message: "Escribe una respuesta válida de hasta 1000 caracteres" });
    await deleteExpiredRequests({ _id: req.params.id, provider: req.providerId });
    const item = await Request.findOneAndUpdate({ _id: req.params.id, provider: req.providerId }, { reply: reply.trim(), replyRead: false, replyHidden: false }, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ message: "Petición no encontrada" });
    if (item.order) await Order.updateOne({ _id: item.order, provider: req.providerId, "items.request": item._id }, { $set: { "items.$.reply": item.reply } });
    res.json({ reply: item.reply });
  } catch { res.status(500).json({ message: "No fue posible guardar la respuesta" }); }
}

export async function hideRequestReply(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.reply !== "string" || !req.body.reply) return res.status(400).json({ message: "Notificación inválida" });
    const item = await Request.findOneAndUpdate({ _id: req.params.id, customer: req.userId, reply: req.body.reply }, { replyRead: true, replyHidden: true }, { new: true });
    if (!item) return res.status(404).json({ message: "Notificación no encontrada o actualizada" });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible eliminar la notificación" }); }
}

export async function readRequestReply(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Petición inválida" });
    const item = await Request.findOneAndUpdate({ _id: req.params.id, customer: req.userId, reply: { $ne: "" } }, { replyRead: true }, { new: true });
    if (!item) return res.status(404).json({ message: "Respuesta no encontrada" });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible actualizar la notificación" }); }
}
