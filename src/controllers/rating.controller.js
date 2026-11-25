import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import Rating from "../models/Rating.js";

export async function customerRatings(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user || !["cliente", "proveedor"].includes(user.role)) return res.status(403).json({ message: "Inicia sesión para consultar tus calificaciones" });
    const items = await Rating.find({ customer: req.userId }).select("provider stars");
    res.json({ items });
  } catch { res.status(500).json({ message: "No fue posible consultar tus calificaciones" }); }
}

export async function saveRating(req, res) {
  try {
    const user = await User.findById(req.userId).select("role");
    const stars = Number(req.body?.stars);
    if (!user || !["cliente", "proveedor"].includes(user.role)) return res.status(403).json({ message: "Inicia sesión para calificar" });
    if (!mongoose.isValidObjectId(req.params.providerId) || !Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ message: "Selecciona entre 1 y 5 estrellas" });
    const hasOrder = await Order.exists({ customer: req.userId, provider: req.params.providerId });
    if (!hasOrder) return res.status(403).json({ message: "Solo puedes calificar a proveedores a quienes hayas pedido" });
    const rating = await Rating.findOneAndUpdate(
      { customer: req.userId, provider: req.params.providerId },
      { stars, providerRead: false },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json({ rating, message: "Gracias por calificar a este proveedor." });
  } catch { res.status(500).json({ message: "No fue posible guardar tu calificación" }); }
}

export async function providerRatings(req, res) {
  try {
    const [summary] = await Rating.aggregate([
      { $match: { provider: new mongoose.Types.ObjectId(req.providerId) } },
      { $group: { _id: "$provider", average: { $avg: "$stars" }, count: { $sum: 1 } } }
    ]);
    const items = await Rating.find({ provider: req.providerId }).populate("customer", "name").sort({ updatedAt: -1 });
    res.json({ average: summary ? Math.round(summary.average * 10) / 10 : 0, count: summary?.count || 0, items });
  } catch { res.status(500).json({ message: "No fue posible consultar las calificaciones" }); }
}
