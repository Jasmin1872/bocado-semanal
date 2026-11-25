import crypto from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User.js";
import Provider from "../models/Provider.js";
import Dish from "../models/Dish.js";
import Menu from "../models/Menu.js";
import Order from "../models/Order.js";
import Request from "../models/Request.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import { currentMenus } from "./menuDates.js";

function result(attempt) {
  return { checkoutId: attempt.checkoutId, reference: attempt.reference, method: attempt.method, status: attempt.status, total: attempt.total, createdAt: attempt.createdAt, orders: attempt.orders };
}

function menuTotal(group, dishes, menus) {
  const bundles = group.menuBundles || [];
  if (!Array.isArray(bundles) || bundles.length > 50 || new Set(bundles.map((item) => item?.menu)).size !== bundles.length) throw new Error("Los datos del menú son inválidos.");
  const remaining = new Map(group.items.map((item) => [item.dish, item.quantity]));
  let total = group.items.reduce((sum, item) => sum + Math.round(dishes.find((dish) => String(dish._id) === item.dish).price * 100) * item.quantity, 0);
  const saved = [];
  for (const bundle of bundles) {
    if (!bundle || !mongoose.isValidObjectId(bundle.menu) || !Number.isInteger(bundle.quantity) || bundle.quantity < 1 || bundle.quantity > 99 || typeof bundle.expectedPrice !== "number" || !Number.isFinite(bundle.expectedPrice) || bundle.expectedPrice < 0) throw new Error("Los datos del menú son inválidos.");
    const menu = menus.find((entry) => String(entry._id) === bundle.menu);
    if (!menu || typeof menu.price !== "number" || Math.round(menu.price * 100) !== Math.round(bundle.expectedPrice * 100) || menu.dishes.length < 3 || menu.dishes.length > 5) throw new Error("El menú cambió o ya no está disponible. Revisa tu carrito.");
    for (const id of menu.dishes.map(String)) {
      const dish = dishes.find((entry) => String(entry._id) === id);
      if (!dish || (remaining.get(id) || 0) < bundle.quantity) throw new Error("El menú cambió o ya no está disponible. Revisa tu carrito.");
      remaining.set(id, remaining.get(id) - bundle.quantity);
      total -= Math.round(dish.price * 100) * bundle.quantity;
    }
    total += Math.round(menu.price * 100) * bundle.quantity;
    saved.push({ menu: menu._id, week: menu.week, price: menu.price, quantity: bundle.quantity });
  }
  return { total: total / 100, bundles: saved };
}

export async function simulateCheckout(req, res) {
  let session;
  try {
    if (process.env.NODE_ENV === "production" && process.env.DEMO_PAYMENTS_ENABLED !== "true") return res.status(403).json({ message: "La simulación no está habilitada" });
    const user = await User.findById(req.userId).select("role");
    if (!user || user.role !== "cliente") return res.status(403).json({ message: "Inicia sesión para continuar" });
    const { checkoutId, method, credentials, orders } = req.body;
    if (typeof checkoutId !== "string" || !/^[a-zA-Z0-9-]{16,80}$/.test(checkoutId) || !["demo_card", "demo_paypal"].includes(method) || !credentials || typeof credentials !== "object" || !Array.isArray(orders) || !orders.length || orders.length > 50 || new Set(orders.map((group) => group?.provider)).size !== orders.length || orders.some((group) => !group || !mongoose.isValidObjectId(group.provider) || !Array.isArray(group.items) || !group.items.length || group.items.length > 50 || new Set(group.items.map((item) => item?.dish)).size !== group.items.length || group.items.some((item) => !item || !mongoose.isValidObjectId(item.dish) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || typeof item.expectedPrice !== "number" || !Number.isFinite(item.expectedPrice) || item.expectedPrice < 0 || (item.comment !== undefined && (typeof item.comment !== "string" || item.comment.trim().length > 1000)) || (item.requestId && !mongoose.isValidObjectId(item.requestId))))) return res.status(400).json({ message: "Datos de simulación inválidos" });
    const number = typeof credentials.number === "string" ? credentials.number.replace(/\s/g, "") : "";
    const expiry = typeof credentials.expiry === "string" ? credentials.expiry : "";
    const cvv = typeof credentials.cvv === "string" ? credentials.cvv : "";
    const email = typeof credentials.email === "string" ? credentials.email.trim().toLowerCase() : "";
    const validCard = ["4242424242424242", "5555555555554444", "4000056655665556"].includes(number) && expiry === "12/30" && cvv === "123";
    const validAccount = ["cliente1@example.com", "cliente2@example.com", "cliente3@example.com"].includes(email);
    const status = (method === "demo_card" ? validCard : validAccount) ? "approved" : "rejected";
    const fingerprint = crypto.createHash("sha256").update(JSON.stringify({ method, orders })).digest("hex");
    await PaymentAttempt.init();
    const previous = await PaymentAttempt.findOne({ customer: req.userId, checkoutId });
    if (previous) return previous.fingerprint === fingerprint ? res.json(result(previous)) : res.status(409).json({ message: "Este intento corresponde a otro carrito o método" });
    session = await mongoose.startSession();
    let attempt;
    await session.withTransaction(async () => {
      const groups = [];
      let total = 0;
      for (const group of orders) {
        if (!await Provider.exists({ _id: group.provider, reviewStatus: "aprobado" }).session(session)) throw new Error("Algunos platillos ya no están disponibles. Revisa tu carrito.");
        const ids = group.items.map((item) => item.dish);
        const dishes = await Dish.find({ _id: { $in: ids }, provider: group.provider, available: true }).session(session);
        const menus = await Menu.find({ ...currentMenus(), provider: group.provider, dishes: { $in: ids } }).select("dishes price week").session(session);
        const published = new Set(menus.flatMap((menu) => menu.dishes.map(String)));
        if (dishes.length !== ids.length || ids.some((id) => !published.has(id))) throw new Error("Algunos platillos ya no están disponibles. Revisa tu carrito.");
        const items = [], requestIds = [];
        for (const item of group.items) {
          const dish = dishes.find((entry) => String(entry._id) === item.dish);
          if (Math.round(dish.price * 100) !== Math.round(item.expectedPrice * 100)) throw new Error("El precio de un platillo cambió. Actualiza tu carrito antes de continuar.");
          let reply = "";
          if (item.requestId) {
            const request = await Request.findOne({ _id: item.requestId, customer: req.userId, provider: group.provider, dish: item.dish, order: null, $or: [{ reply: { $ne: "" } }, { createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }] }).session(session);
            if (!request || request.message !== (item.comment || "").trim()) throw new Error("No se encontró el comentario enviado para este platillo.");
            reply = request.reply; requestIds.push(request._id);
          } else if ((item.comment || "").trim()) throw new Error("Envía el comentario al proveedor antes de continuar.");
          items.push({ dish: dish._id, name: dish.name, price: dish.price, quantity: item.quantity, comment: (item.comment || "").trim(), reply, request: item.requestId || undefined });
        }
        const calculated = menuTotal(group, dishes, menus);
        const groupTotal = calculated.total;
        total += groupTotal; groups.push({ provider: group.provider, items, total: groupTotal, menuBundles: calculated.bundles, requestIds });
      }
      const [created] = await PaymentAttempt.create([{ customer: req.userId, checkoutId, fingerprint, reference: `DEMO-${crypto.randomBytes(8).toString("hex").toUpperCase()}`, method, status, total: Math.round(total * 100) / 100, orders: [] }], { session });
      if (status === "approved") {
        for (const group of groups) {
          const [order] = await Order.create([{ provider: group.provider, customer: req.userId, items: group.items, menuBundles: group.menuBundles, total: group.total, status: "recibido", payment: "simulado", paymentMethod: method, paymentStatus: "approved", paymentReference: created.reference, paidAt: new Date() }], { session });
          if (group.requestIds.length) await Request.updateMany({ _id: { $in: group.requestIds }, customer: req.userId, order: null }, { order: order._id }, { session });
          created.orders.push(order._id);
        }
        await created.save({ session });
      }
      attempt = created;
    });
    res.status(201).json(result(attempt));
  } catch (error) {
    if (typeof req.body.checkoutId === "string") {
      const previous = await PaymentAttempt.findOne({ customer: req.userId, checkoutId: req.body.checkoutId });
      if (previous) {
        const fingerprint = crypto.createHash("sha256").update(JSON.stringify({ method: req.body.method, orders: req.body.orders })).digest("hex");
        return previous.fingerprint === fingerprint ? res.json(result(previous)) : res.status(409).json({ message: "Este intento corresponde a otro carrito o método" });
      }
    }
    const known = ["Algunos platillos ya no están disponibles. Revisa tu carrito.", "El precio de un platillo cambió. Actualiza tu carrito antes de continuar.", "No se encontró el comentario enviado para este platillo.", "Envía el comentario al proveedor antes de continuar.", "Los datos del menú son inválidos.", "El menú cambió o ya no está disponible. Revisa tu carrito."];
    res.status(known.includes(error.message) ? 400 : 500).json({ message: known.includes(error.message) ? error.message : "No fue posible completar la simulación" });
  } finally { if (session) await session.endSession(); }
}
export async function checkoutResult(req, res) {
  try {
    if (process.env.NODE_ENV === "production" && process.env.DEMO_PAYMENTS_ENABLED !== "true") return res.status(403).json({ message: "La simulación no está habilitada" });
    const user = await User.findById(req.userId).select("role");
    if (!user || user.role !== "cliente") return res.status(403).json({ message: "Inicia sesión con una cuenta de cliente" });
    const attempt = await PaymentAttempt.findOne({ customer: req.userId, checkoutId: req.params.id });
    if (!attempt) return res.status(404).json({ message: "Aún no hay resultado para este intento" });
    res.json(result(attempt));
  } catch { res.status(500).json({ message: "No fue posible consultar el resultado" }); }
}

export async function checkoutQuote(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || user.role !== "cliente") return res.status(403).json({ message: "Inicia sesión para consultar el total" });
    const groups = req.body.orders;
    if (!Array.isArray(groups) || !groups.length || groups.length > 50 || new Set(groups.map((group) => group?.provider)).size !== groups.length || groups.some((group) => !group || !mongoose.isValidObjectId(group.provider) || !Array.isArray(group.items) || !group.items.length || group.items.length > 50 || new Set(group.items.map((item) => item?.dish)).size !== group.items.length || group.items.some((item) => !item || !mongoose.isValidObjectId(item.dish) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || typeof item.expectedPrice !== "number" || !Number.isFinite(item.expectedPrice) || item.expectedPrice < 0))) return res.status(400).json({ message: "Datos del carrito inválidos" });
    const totals = [];
    for (const group of groups) {
      if (!await Provider.exists({ _id: group.provider, reviewStatus: "aprobado" })) return res.status(400).json({ message: "Algunos platillos ya no están disponibles. Revisa tu carrito." });
      const ids = group.items.map((item) => item.dish);
      const dishes = await Dish.find({ _id: { $in: ids }, provider: group.provider, available: true });
      const menus = await Menu.find({ ...currentMenus(), provider: group.provider, dishes: { $in: ids } }).select("dishes price week");
      const published = new Set(menus.flatMap((menu) => menu.dishes.map(String)));
      if (dishes.length !== ids.length || ids.some((id) => !published.has(id))) return res.status(400).json({ message: "Algunos platillos ya no están disponibles. Revisa tu carrito." });
      for (const item of group.items) {
        const dish = dishes.find((entry) => String(entry._id) === item.dish);
        if (Math.round(dish.price * 100) !== Math.round(item.expectedPrice * 100)) return res.status(400).json({ message: "El precio de un platillo cambió. Actualiza tu carrito antes de continuar." });

      }
      const calculated = menuTotal(group, dishes, menus);
      totals.push({ provider: group.provider, total: calculated.total });
    }
    res.json({ groups: totals, total: Math.round(totals.reduce((sum, group) => sum + group.total, 0) * 100) / 100 });
  } catch (error) { const known = ["Los datos del menú son inválidos.", "El menú cambió o ya no está disponible. Revisa tu carrito."]; res.status(known.includes(error.message) ? 400 : 500).json({ message: known.includes(error.message) ? error.message : "No fue posible consultar el total" }); }
}