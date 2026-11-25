import mongoose from "mongoose";
import User from "../models/User.js";
import Provider from "../models/Provider.js";
import Dish from "../models/Dish.js";
import Menu from "../models/Menu.js";
import Order from "../models/Order.js";
import Request from "../models/Request.js";
import { currentMenus } from "./menuDates.js";

export async function createOrder(req, res) {
  let session;
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || user.role !== "cliente") return res.status(403).json({ message: "Inicia sesión con una cuenta de cliente" });
    const { payment } = req.body;
    const groups = Array.isArray(req.body.orders) ? req.body.orders : [{ provider: req.body.provider, items: req.body.items }];
    if (payment !== "simulado" || !groups.length || groups.length > 50 || new Set(groups.map((group) => group?.provider)).size !== groups.length || groups.some((group) => !group || !mongoose.isValidObjectId(group.provider) || !Array.isArray(group.items) || !group.items.length || group.items.length > 50 || group.items.some((item) => !item || !mongoose.isValidObjectId(item.dish) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || (item.comment !== undefined && (typeof item.comment !== "string" || item.comment.trim().length > 1000)) || (item.requestId && !mongoose.isValidObjectId(item.requestId))) || new Set(group.items.map((item) => item.dish)).size !== group.items.length)) return res.status(400).json({ message: "Datos del pedido inválidos" });
    session = await mongoose.startSession();
    let orders = [];
    await session.withTransaction(async () => {
      orders = [];
      for (const { provider, items } of groups) {
        if (!await Provider.exists({ _id: provider, reviewStatus: "aprobado" }).session(session)) throw new Error("Algunos platillos ya no están disponibles");
        const ids = items.map((item) => item.dish);
        const dishes = await Dish.find({ _id: { $in: ids }, provider, available: true }).session(session);
        const menus = await Menu.find({ ...currentMenus(), provider, dishes: { $in: ids } }).select("dishes").session(session);
        const published = new Set(menus.flatMap((menu) => menu.dishes.map(String)));
        if (dishes.length !== ids.length || ids.some((id) => !published.has(id))) throw new Error("Algunos platillos ya no están disponibles");
        const orderItems = [];
        const requestIds = [];
        for (const item of items) {
          const dish = dishes.find((d) => String(d._id) === item.dish);
          let reply = "";
          if (item.requestId) {
            const request = await Request.findOne({ _id: item.requestId, customer: req.userId, provider, dish: item.dish, order: null, $or: [{ reply: { $ne: "" } }, { createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }] }).session(session);
            if (!request || request.message !== (item.comment || "").trim()) throw new Error("No se encontró el comentario enviado para este platillo");
            reply = request.reply; requestIds.push(request._id);
          } else if ((item.comment || "").trim()) throw new Error("Envía el comentario al proveedor antes de confirmar el pedido");
          orderItems.push({ dish: dish._id, name: dish.name, price: dish.price, quantity: item.quantity, comment: (item.comment || "").trim(), reply, request: item.requestId || undefined });
        }
        const total = Math.round(orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
        const [order] = await Order.create([{ provider, customer: req.userId, items: orderItems, status: "recibido", total, payment: "simulado" }], { session });
        if (requestIds.length) await Request.updateMany({ _id: { $in: requestIds }, customer: req.userId, order: null }, { order: order._id }, { session });
        orders.push(order);
      }
    });
    res.status(201).json({ order: orders[0], orders });
  } catch (error) { const messages = ["Algunos platillos ya no están disponibles", "No se encontró el comentario enviado para este platillo", "Envía el comentario al proveedor antes de confirmar el pedido"]; res.status(messages.includes(error.message) ? 400 : 500).json({ message: messages.includes(error.message) ? error.message : "No fue posible guardar el pedido" }); }
  finally { if (session) await session.endSession(); }
}

export async function readOrderStatus(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body.status !== "string") return res.status(400).json({ message: "Notificación inválida" });
    const order = await Order.findOneAndUpdate({ _id: req.params.id, customer: req.userId, status: req.body.status }, { customerStatusUnread: false }, { new: true });
    if (!order) return res.status(404).json({ message: "Pedido o estado no encontrado" });
    res.json({ ok: true });
  } catch { res.status(500).json({ message: "No fue posible actualizar la notificación" }); }
}

export async function customerOrders(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || !["cliente", "proveedor"].includes(user.role)) return res.status(403).json({ message: "Inicia sesión para consultar tus pedidos" });
    const items = await Order.find({ customer: req.userId }).populate("provider", "nombreNegocio").sort({ createdAt: -1 });
    res.json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar tus pedidos" }); }
}
