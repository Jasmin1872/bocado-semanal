import mongoose from "mongoose";
import crypto from "node:crypto";
import Dish from "../models/Dish.js";
import Menu from "../models/Menu.js";
import Order from "../models/Order.js";
import Request from "../models/Request.js";
import Rating from "../models/Rating.js";
import Provider from "../models/Provider.js";
import SecureDocument from "../models/SecureDocument.js";
import OfflineDraftSync from "../models/OfflineDraftSync.js";
import { encryptionKey, encrypt, decrypt, validFile, saveDocument } from "./secureFiles.js";
import { validMenuDates, mondayOf, exceedsWeeklyMenuLimit } from "./menuDates.js";

export async function getLogo(req, res) {
  try {
    const profile = await Provider.findOne({ _id: req.providerId }).select("logo");
    if (!profile?.logo || !mongoose.isValidObjectId(profile.logo)) return res.status(404).json({ message: "No hay logotipo" });
    const doc = await SecureDocument.findOne({ _id: profile.logo, provider: req.providerId, type: "logo" }).select("+content +iv +tag");
    if (!doc) return res.status(404).json({ message: "No hay logotipo" });
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    res.type(doc.mime).send(decrypt(doc));
  } catch (e) {
    res.status(500).json({ message: "Error al consultar el logotipo" });
  }
}

export async function saveBankData(req, res) {
  let session;
  try {
    const { banco, titular, numeroCuenta, clabe, curp = "" } = req.body;
    if (typeof banco !== "string" || !banco.trim() || typeof titular !== "string" || !titular.trim() ||
        typeof numeroCuenta !== "string" || !/^\d+$/.test(numeroCuenta) ||
        typeof clabe !== "string" || !/^\d{18}$/.test(clabe) || typeof curp !== "string" || !validFile(req.file)) {
      return res.status(400).json({ message: "Completa los datos bancarios y adjunta un estado de cuenta válido" });
    }
    try { encryptionKey(); } catch { return res.status(503).json({ message: "La protección de documentos aún no está configurada" }); }
    const encrypted = encrypt(Buffer.from(JSON.stringify({ banco: banco.trim(), titular: titular.trim(), numeroCuenta, clabe })));
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const statement = await saveDocument(req.file, req.providerId, "estadoCuenta", session);
      const profile = await Provider.findOneAndUpdate({ _id: req.providerId }, {
        datosBancarios: { contenido: encrypted.content, iv: encrypted.iv, tag: encrypted.tag, estadoCuenta: statement },
        curp: curp.trim().toUpperCase()
      }, { session, new: true, runValidators: true });
      if (!profile) throw new Error("Perfil no encontrado");
    });
    res.json({ complete: true });
  } catch (e) {
    res.status(500).json({ message: "Error al guardar los datos bancarios" });
  } finally {
    if (session) await session.endSession();
  }
}

export async function updateLogo(req, res) {
  let session;
  try {
    if (!validFile(req.file, true)) return res.status(400).json({ message: "El logotipo debe ser JPG, PNG o WEBP y pesar hasta 4 MB" });
    try { encryptionKey(); } catch { return res.status(503).json({ message: "La protección de documentos aún no está configurada" }); }
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const logo = await saveDocument(req.file, req.providerId, "logo", session);
      const profile = await Provider.findOneAndUpdate({ _id: req.providerId }, { logo: String(logo) }, { session, new: true });
      if (!profile) throw new Error("Perfil no encontrado");
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar el logotipo" });
  } finally {
    if (session) await session.endSession();
  }
}

export async function getProfile(req, res) {
  try {
    const profile = await Provider.findOne({ _id: req.providerId })
      .select("nombreNegocio descripcionNegocio domicilio curp");
    if (!profile) return res.status(404).json({ message: "Perfil no encontrado" });
    res.json({ profile });
  } catch (e) {
    res.status(500).json({ message: "Error al consultar el perfil" });
  }
}

export async function updateProfile(req, res) {
  try {
    const { nombreNegocio, descripcionNegocio, domicilio, curp = "" } = req.body;
    const fields = ["calle", "numeroExterior", "colonia", "codigoPostal", "ciudad", "estado"];
    if (typeof nombreNegocio !== "string" || !nombreNegocio.trim() ||
        typeof descripcionNegocio !== "string" || !descripcionNegocio.trim() ||
        typeof curp !== "string" || !domicilio || typeof domicilio !== "object" ||
        fields.some((field) => typeof domicilio[field] !== "string" || !domicilio[field].trim()) ||
        (domicilio.numeroInterior !== undefined && typeof domicilio.numeroInterior !== "string") ||
        !/^\d{5}$/.test(domicilio.codigoPostal.trim())) {
      return res.status(400).json({ message: "Completa los datos del negocio y un domicilio válido" });
    }
    const updatedAddress = {};
    for (const field of fields) updatedAddress[field] = domicilio[field].trim();
    updatedAddress.numeroInterior = (domicilio.numeroInterior || "").trim();
    const profile = await Provider.findOneAndUpdate(
      { _id: req.providerId },
      { nombreNegocio: nombreNegocio.trim(), descripcionNegocio: descripcionNegocio.trim(), domicilio: updatedAddress, curp: curp.trim().toUpperCase() },
      { new: true, runValidators: true }
    ).select("nombreNegocio descripcionNegocio domicilio curp");
    if (!profile) return res.status(404).json({ message: "Perfil no encontrado" });
    res.json({ profile });
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar el perfil" });
  }
}

export function bankStatus(req, res) {
  res.json({ complete: req.bankReady });
}

export async function listDishes(req, res) {
  try {
    const items = await Dish.find({ provider: req.providerId }).sort({ createdAt: -1 });
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "Error al consultar platillos" });
  }
}

export async function createDish(req, res) {
  try {
    const { name, description = "", ingredients, price, available = true } = req.body;
    if (available && !req.bankReady) {
      return res.status(403).json({ message: "Completa tus datos bancarios antes de publicar platillos" });
    }
    if (typeof name !== "string" || !name.trim() || typeof description !== "string" || typeof ingredients !== "string" || !ingredients.trim() ||
        typeof price !== "number" || !Number.isFinite(price) || price < 0 || typeof available !== "boolean") {
      return res.status(400).json({ message: "Datos del platillo inválidos" });
    }

    const dish = await Dish.create({ provider: req.providerId, name, description, ingredients, price, available });
    res.status(201).json({ dish });
  } catch (e) {
    res.status(500).json({ message: "Error al crear el platillo" });
  }
}

export async function updateDish(req, res) {
  try {
    const { id } = req.params;
    const { name, description, ingredients, price, available } = req.body;
    if (available === true && !req.bankReady) {
      return res.status(403).json({ message: "Completa tus datos bancarios antes de publicar platillos" });
    }
    if (!mongoose.isValidObjectId(id) ||
        (name !== undefined && (typeof name !== "string" || !name.trim())) ||
        (description !== undefined && typeof description !== "string") ||
        (ingredients !== undefined && (typeof ingredients !== "string" || !ingredients.trim())) ||
        (price !== undefined && (typeof price !== "number" || !Number.isFinite(price) || price < 0)) ||
        (available !== undefined && typeof available !== "boolean")) {
      return res.status(400).json({ message: "Datos del platillo inválidos" });
    }

    const changes = {};
    if (name !== undefined) changes.name = name;
    if (description !== undefined) changes.description = description;
    if (ingredients !== undefined) changes.ingredients = ingredients;
    if (price !== undefined) changes.price = price;
    if (available !== undefined) changes.available = available;

    const dish = await Dish.findOneAndUpdate({ _id: id, provider: req.providerId }, changes, { new: true, runValidators: true });
    if (!dish) return res.status(404).json({ message: "Platillo no encontrado" });
    res.json({ dish });
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar el platillo" });
  }
}

export async function syncOfflineDraft(req, res) {
  let session;
  try {
    const { clientId, sourceId, baseUpdatedAt, week, startDate, endDate, price, dishes } = req.body || {};
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de guardar el menú." });
    if (typeof clientId !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(clientId) ||
        (sourceId && (!mongoose.isValidObjectId(sourceId) || !baseUpdatedAt || Number.isNaN(Date.parse(baseUpdatedAt)))) ||
        typeof week !== "string" || !week.trim() || !validMenuDates(startDate, endDate) ||
        typeof price !== "number" || !Number.isFinite(price) || price < 0 || !Array.isArray(dishes) || dishes.length > 5 ||
        dishes.some((dish) => !dish || typeof dish.name !== "string" || !dish.name.trim() || typeof dish.description !== "string" || typeof dish.ingredients !== "string" || !dish.ingredients.trim() || typeof dish.price !== "number" || !Number.isFinite(dish.price) || dish.price < 0 || typeof dish.available !== "boolean")) {
      return res.status(400).json({ message: "Revisa los datos del borrador y sus platillos." });
    }
    const fingerprint = crypto.createHash("sha256").update(JSON.stringify({ sourceId, baseUpdatedAt, week, startDate, endDate, price, dishes })).digest("hex");
    await OfflineDraftSync.init();
    const existing = await OfflineDraftSync.findOne({ provider: req.providerId, clientId });
    if (existing) {
      if (existing.fingerprint !== fingerprint) return res.status(409).json({ message: "El borrador cambió después del intento de sincronización. Revisa los datos antes de continuar." });
      return res.json({ menu: await Menu.findById(existing.menu).populate("dishes") });
    }
    session = await mongoose.startSession();
    let menuId;
    await session.withTransaction(async () => {
      const previous = await OfflineDraftSync.findOne({ provider: req.providerId, clientId }).session(session);
      if (previous) { if (previous.fingerprint !== fingerprint) throw new Error("El borrador cambió después del intento de sincronización. Revisa los datos antes de continuar."); menuId = previous.menu; return; }
      let source = null;
      if (sourceId) {
        source = await Menu.findOne({ _id: sourceId, provider: req.providerId }).session(session);
        if (!source) throw new Error("El menú original ya no existe.");
        if (new Date(source.updatedAt).getTime() !== new Date(baseUpdatedAt).getTime()) throw new Error("El menú cambió en el servidor. Revisa los cambios antes de sincronizar.");
      }
      const copies = [];
      for (const dish of dishes) {
        let photo;
        if (dish.originalId && mongoose.isValidObjectId(dish.originalId)) {
          if (source && !source.dishes.some((id) => String(id) === dish.originalId)) throw new Error("Un platillo ya no pertenece al menú original.");
          const original = await Dish.findOne({ _id: dish.originalId, provider: req.providerId }).session(session);
          if (!original) throw new Error("No se encontró un platillo original.");
          photo = original.photo;
          if (!source) await Dish.updateOne({ _id: original._id, provider: req.providerId }, { usedInMenu: true }, { session });
        }
        const [copy] = await Dish.create([{ provider: req.providerId, name: dish.name.trim(), description: dish.description.trim(), ingredients: dish.ingredients.trim(), price: dish.price, available: dish.available, photo, usedInMenu: true }], { session });
        copies.push(copy._id);
      }
      if (source) {
        source.week = week.trim(); source.startDate = startDate; source.endDate = endDate; source.price = price; source.status = "borrador"; source.dishes = copies;
        await source.save({ session }); menuId = source._id;
      } else {
        const [created] = await Menu.create([{ provider: req.providerId, week: week.trim(), startDate, endDate, price, status: "borrador", dishes: copies }], { session });
        menuId = created._id;
      }
      await OfflineDraftSync.create([{ provider: req.providerId, clientId, menu: menuId, fingerprint }], { session });
    });
    res.json({ menu: await Menu.findById(menuId).populate("dishes") });
  } catch (error) {
    if (error?.code === 11000 && typeof req.body?.clientId === "string") {
      const existing = await OfflineDraftSync.findOne({ provider: req.providerId, clientId: req.body.clientId });
      if (existing) {
        const { sourceId, baseUpdatedAt, week, startDate, endDate, price, dishes } = req.body;
        const fingerprint = crypto.createHash("sha256").update(JSON.stringify({ sourceId, baseUpdatedAt, week, startDate, endDate, price, dishes })).digest("hex");
        if (existing.fingerprint !== fingerprint) return res.status(409).json({ message: "El borrador cambió después del intento de sincronización. Revisa los datos antes de continuar." });
        return res.json({ menu: await Menu.findById(existing.menu).populate("dishes") });
      }
    }
    const known = ["El borrador cambió después del intento de sincronización. Revisa los datos antes de continuar.", "El menú original ya no existe.", "El menú cambió en el servidor. Revisa los cambios antes de sincronizar.", "Un platillo ya no pertenece al menú original.", "No se encontró un platillo original."];
    res.status(known.includes(error.message) ? 409 : 500).json({ message: known.includes(error.message) ? error.message : "No fue posible sincronizar el borrador." });
  } finally { if (session) await session.endSession(); }
}

export async function listMenus(req, res) {
  try {
    const items = await Menu.find({ provider: req.providerId }).populate("dishes").sort({ createdAt: -1 });
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "Error al consultar menús" });
  }
}

async function checkWeeklyMenuLimit(providerId, startDate, endDate, excludeId, session) {
  // Serializa las publicaciones concurrentes del mismo proveedor.
  await Provider.updateOne({ _id: providerId }, { $inc: { menuPublicationRevision: 1 } }, { session });
  const finalWeek = new Date(mondayOf(endDate) + "T00:00:00Z");
  finalWeek.setUTCDate(finalWeek.getUTCDate() + 6);
  const query = { provider: providerId, status: "publicado", startDate: { $lte: finalWeek.toISOString().slice(0, 10) }, endDate: { $gte: mondayOf(startDate) } };
  if (excludeId) query._id = { $ne: excludeId };
  const menus = await Menu.find(query).select("startDate endDate").session(session).lean();
  if (exceedsWeeklyMenuLimit(menus, startDate, endDate)) {
    const error = new Error("Solo puedes tener hasta 3 menús publicados por semana. Cambia las fechas o guarda este menú como borrador.");
    error.code = "WEEKLY_MENU_LIMIT";
    throw error;
  }
}

export async function createMenu(req, res) {
  try {
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de crear un menú" });
    const { week, dishes, status = "borrador", startDate, endDate, price } = req.body;
    if (typeof week !== "string" || !week.trim() || !Array.isArray(dishes) ||
        (status === "publicado" && dishes.length < 3) || dishes.length > 5 ||
        dishes.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id)) ||
        new Set(dishes.map((id) => id.toLowerCase())).size !== dishes.length || !["borrador", "publicado"].includes(status) || !validMenuDates(startDate, endDate) || typeof price !== "number" || !Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: status === "publicado" && Array.isArray(dishes) && dishes.length < 3 ? "Un menú requiere mínimo 3 platillos para publicarse" : "Indica semana, fechas, precio válido y hasta 5 platillos distintos" });
    }

    const count = await Dish.countDocuments({ _id: { $in: dishes }, provider: req.providerId });
    if (count !== dishes.length) {
      return res.status(400).json({ message: "Los platillos deben pertenecer al proveedor" });
    }

    if (status === "publicado") {
      const items = await Dish.find({ _id: { $in: dishes }, provider: req.providerId }).select("ingredients");
      if (items.some((dish) => !dish.ingredients?.trim())) return res.status(400).json({ message: "Completa los ingredientes de todos los platillos antes de publicar" });
    }

    const values = { provider: req.providerId, week: week.trim(), dishes, status, startDate, endDate, price };
    let menu;
    if (status === "publicado") {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await checkWeeklyMenuLimit(req.providerId, startDate, endDate, null, session);
          [menu] = await Menu.create([values], { session });
        });
      } finally { await session.endSession(); }
    } else menu = await Menu.create(values);
    res.status(201).json({ menu });
  } catch (e) {
    if (e.code === "WEEKLY_MENU_LIMIT") return res.status(409).json({ message: e.message });
    res.status(500).json({ message: "Error al crear el menú" });
  }
}

export async function updateMenu(req, res) {
  try {
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de actualizar un menú" });
    const { id } = req.params;
    const { week, dishes, status = "borrador", startDate, endDate, price } = req.body;
    if (!mongoose.isValidObjectId(id) || typeof week !== "string" || !week.trim() ||
        !Array.isArray(dishes) || (status === "publicado" && dishes.length < 3) || dishes.length > 5 ||
        dishes.some((dishId) => typeof dishId !== "string" || !mongoose.isValidObjectId(dishId)) ||
        new Set(dishes.map((dishId) => dishId.toLowerCase())).size !== dishes.length || !["borrador", "publicado"].includes(status) || !validMenuDates(startDate, endDate) || typeof price !== "number" || !Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: status === "publicado" && Array.isArray(dishes) && dishes.length < 3 ? "Un menú requiere mínimo 3 platillos para publicarse" : "Indica semana, fechas, precio válido y hasta 5 platillos distintos" });
    }

    const count = await Dish.countDocuments({ _id: { $in: dishes }, provider: req.providerId });
    if (count !== dishes.length) {
      return res.status(400).json({ message: "Los platillos deben pertenecer al proveedor" });
    }

    if (status === "publicado") {
      const items = await Dish.find({ _id: { $in: dishes }, provider: req.providerId }).select("ingredients");
      if (items.some((dish) => !dish.ingredients?.trim())) return res.status(400).json({ message: "Completa los ingredientes de todos los platillos antes de publicar" });
    }

    const filter = { _id: id, provider: req.providerId };
    const values = { week: week.trim(), dishes, status, startDate, endDate, price };
    let menu;
    if (status === "publicado") {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await checkWeeklyMenuLimit(req.providerId, startDate, endDate, id, session);
          menu = await Menu.findOneAndUpdate(filter, values, { new: true, runValidators: true, session });
        });
      } finally { await session.endSession(); }
    } else menu = await Menu.findOneAndUpdate(filter, values, { new: true, runValidators: true });
    if (!menu) return res.status(404).json({ message: "Menú no encontrado" });
    res.json({ menu });
  } catch (e) {
    if (e.code === "WEEKLY_MENU_LIMIT") return res.status(409).json({ message: e.message });
    res.status(500).json({ message: "Error al actualizar el menú" });
  }
}

export async function editDraftDish(req, res) {
  let session;
  try {
    const { id, dishId } = req.params;
    const { name, description = "", ingredients, price, available = true } = req.body;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(dishId) || typeof name !== "string" || !name.trim() || typeof description !== "string" || typeof ingredients !== "string" || !ingredients.trim() || typeof price !== "number" || !Number.isFinite(price) || price < 0 || typeof available !== "boolean") return res.status(400).json({ message: "Datos del platillo inválidos" });
    if (available && !req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de publicar platillos" });
    session = await mongoose.startSession();
    let copy;
    let found = true;
    await session.withTransaction(async () => {
      const menu = await Menu.findOne({ _id: id, provider: req.providerId, dishes: dishId }).session(session);
      const original = await Dish.findOne({ _id: dishId, provider: req.providerId }).session(session);
      if (!menu || !original) { found = false; return; }
      const created = await Dish.create([{ provider: req.providerId, name: name.trim(), description: description.trim(), ingredients: ingredients.trim(), price, available, photo: original.photo, usedInMenu: true }], { session });
      copy = created[0];
      menu.dishes = menu.dishes.map((item) => String(item) === String(dishId) ? copy._id : item);
      await menu.save({ session });
    });
    if (!found) return res.status(404).json({ message: "Platillo o menú no encontrado" });
    res.json({ dish: copy });
  } catch { res.status(500).json({ message: "No fue posible editar el platillo del menú" }); }
  finally { if (session) await session.endSession(); }
}

export async function addMenuDish(req, res) {
  let session;
  try {
    const { name, description = "", ingredients, price, available = true } = req.body;
    if (!mongoose.isValidObjectId(req.params.id) || typeof name !== "string" || !name.trim() || typeof description !== "string" || typeof ingredients !== "string" || !ingredients.trim() || typeof price !== "number" || !Number.isFinite(price) || price < 0 || typeof available !== "boolean") return res.status(400).json({ message: "Datos del platillo inválidos" });
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de actualizar un menú" });
    session = await mongoose.startSession();
    let dish, issue = "";
    await session.withTransaction(async () => {
      const menu = await Menu.findOne({ _id: req.params.id, provider: req.providerId }).session(session);
      if (!menu) { issue = "Menú no encontrado"; return; }
      if (menu.dishes.length >= 5) { issue = "Tu menú está completo, solo puedes agregar 5 platillos por menú"; return; }
      [dish] = await Dish.create([{ provider: req.providerId, name: name.trim(), description: description.trim(), ingredients: ingredients.trim(), price, available, usedInMenu: true }], { session });
      menu.dishes.push(dish._id);
      await menu.save({ session });
    });
    if (issue) return res.status(issue === "Menú no encontrado" ? 404 : 400).json({ message: issue });
    res.status(201).json({ dish });
  } catch { res.status(500).json({ message: "No fue posible agregar el platillo al menú" }); }
  finally { if (session) await session.endSession(); }
}

export async function reuseMenuAsDraft(req, res) {
  let session;
  try {
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de reutilizar un menú" });
    const { id } = req.params;
    const { week, startDate, endDate, price } = req.body;
    if (!mongoose.isValidObjectId(id) || typeof week !== "string" || !week.trim() || !validMenuDates(startDate, endDate) || typeof price !== "number" || !Number.isFinite(price) || price < 0) return res.status(400).json({ message: "Indica semana, fechas y precio válidos" });
    session = await mongoose.startSession();
    let createdMenu;
    let copies;
    let issue = "";
    await session.withTransaction(async () => {
      const source = await Menu.findOne({ _id: id, provider: req.providerId }).session(session);
      if (!source) { issue = "Menú no encontrado"; return; }
      const originals = await Dish.find({ _id: { $in: source.dishes }, provider: req.providerId }).session(session);
      if (originals.length !== source.dishes.length || originals.length < 3 || originals.length > 5) { issue = "No se encontraron todos los platillos del menú"; return; }
      const ordered = source.dishes.map((dishId) => originals.find((dish) => String(dish._id) === String(dishId)));
      copies = await Dish.insertMany(ordered.map((dish) => ({ provider: req.providerId, name: dish.name, description: dish.description, ingredients: dish.ingredients || "", price: dish.price, available: dish.available, photo: dish.photo, usedInMenu: true })), { session });
      const created = await Menu.create([{ provider: req.providerId, week: week.trim(), startDate, endDate, price, status: "borrador", dishes: copies.map((dish) => dish._id) }], { session });
      createdMenu = created[0];
    });
    if (issue) return res.status(issue === "Menú no encontrado" ? 404 : 400).json({ message: issue });
    res.status(201).json({ menu: createdMenu, dishes: copies });
  } catch { res.status(500).json({ message: "No fue posible reutilizar el menú" }); }
  finally { if (session) await session.endSession(); }
}

export async function reuseMenu(req, res) {
  let session;
  try {
    if (!req.bankReady) return res.status(403).json({ message: "Completa tus datos bancarios antes de reutilizar platillos" });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Menú inválido" });
    session = await mongoose.startSession();
    let copies = [];
    let issue = "";
    await session.withTransaction(async () => {
      const menu = await Menu.findOne({ _id: req.params.id, provider: req.providerId }).session(session);
      if (!menu) { issue = "Menú no encontrado"; return; }
      const allMenus = await Menu.find({ provider: req.providerId }).select("dishes").session(session);
      const assigned = allMenus.flatMap((item) => item.dishes);
      const pending = await Dish.countDocuments({ provider: req.providerId, usedInMenu: { $ne: true }, _id: { $nin: assigned } }).session(session);
      if (pending) { issue = "Termina el menú que estás preparando antes de reutilizar otro."; return; }
      const originals = await Dish.find({ _id: { $in: menu.dishes }, provider: req.providerId }).session(session);
      if (originals.length !== menu.dishes.length || originals.length < 3 || originals.length > 5) { issue = "No se pudieron encontrar todos los platillos del menú."; return; }
      const ordered = menu.dishes.map((id) => originals.find((dish) => String(dish._id) === String(id)));
      copies = await Dish.insertMany(ordered.map((dish) => ({ provider: req.providerId, name: dish.name, description: dish.description, ingredients: dish.ingredients || "", price: dish.price, available: dish.available, photo: dish.photo })), { session });
    });
    if (issue) return res.status(issue === "Menú no encontrado" ? 404 : 400).json({ message: issue });
    res.status(201).json({ items: copies });
  } catch { res.status(500).json({ message: "No fue posible reutilizar el menú" }); }
  finally { if (session) await session.endSession(); }
}

export async function deleteMenu(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Menú inválido" });
    const savedMenu = await Menu.findOne({ _id: req.params.id, provider: req.providerId });
    if (!savedMenu) return res.status(404).json({ message: "Menú no encontrado" });
    await Dish.updateMany({ _id: { $in: savedMenu.dishes }, provider: req.providerId }, { usedInMenu: true });
    const menu = await Menu.findOneAndDelete({ _id: req.params.id, provider: req.providerId });
    if (!menu) return res.status(404).json({ message: "Menú no encontrado" });
    res.json({ message: "Menú eliminado" });
  } catch (e) {
    res.status(500).json({ message: "Error al eliminar el menú" });
  }
}

export async function readProviderNotification(req, res) {
  try {
    const { kind, id } = req.params;
    if (!["order", "request", "rating"].includes(kind) || !mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Notificación inválida" });
    const model = kind === "order" ? Order : kind === "rating" ? Rating : Request;
    const item = await model.findOneAndUpdate({ _id: id, provider: req.providerId }, { providerRead: true }, { new: true });
    if (!item) return res.status(404).json({ message: "Notificación no encontrada" });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "No fue posible actualizar la notificación" });
  }
}

export async function listOrders(req, res) {
  try {
    const filter = { provider: req.providerId };
    if (req.query.group !== undefined) {
      if (!["active", "history"].includes(req.query.group)) return res.status(400).json({ message: "Apartado de pedidos inválido" });
      filter.status = req.query.group === "history" ? { $in: ["listo", "entregado"] } : { $nin: ["listo", "entregado"] };
    }
    if (req.query.page !== undefined) {
      const page = Number(req.query.page);
      if (!Number.isSafeInteger(page) || page < 1) return res.status(400).json({ message: "Página inválida" });
      const total = await Order.countDocuments(filter);
      const pages = Math.max(1, Math.ceil(total / 5));
      const currentPage = Math.min(page, pages);
      const items = await Order.find(filter)
        .populate("customer", "name")
        .populate("items.dish", "name")
        .sort({ createdAt: -1, _id: -1 })
        .skip((currentPage - 1) * 5)
        .limit(5);
      return res.json({ items, page: currentPage, pages, total });
    }
    const items = await Order.find(filter)
      .populate("customer", "name")
      .populate("items.dish", "name")
      .sort({ createdAt: -1 });
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "Error al consultar pedidos" });
  }
}

export async function updateOrderStatus(req, res) {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id) || !["recibido", "en preparación", "listo", "entregado"].includes(status)) {
      return res.status(400).json({ message: "Estado de pedido inválido" });
    }
    const order = await Order.findOneAndUpdate({ _id: req.params.id, provider: req.providerId, status: { $ne: status } }, { status, customerStatusUnread: true }, { new: true, runValidators: true })
      || await Order.findOne({ _id: req.params.id, provider: req.providerId });
    if (!order) return res.status(404).json({ message: "Pedido no encontrado" });
    res.json({ status: order.status });
  } catch (e) {
    res.status(500).json({ message: "Error al actualizar el pedido" });
  }
}

export async function replyOrderItem(req, res) {
  try {
    const { id, itemId } = req.params;
    const { reply } = req.body;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(itemId) || typeof reply !== "string" || !reply.trim() || reply.trim().length > 1000) return res.status(400).json({ message: "Escribe una respuesta válida de hasta 1000 caracteres" });
    const order = await Order.findOneAndUpdate({ _id: id, provider: req.providerId, items: { $elemMatch: { _id: itemId, comment: { $exists: true, $ne: "" } } } }, { $set: { "items.$.reply": reply.trim() } }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ message: "Pedido o comentario no encontrado" });
    const item = order.items.id(itemId);
    if (item.request) await Request.findOneAndUpdate({ _id: item.request, provider: req.providerId }, { reply: item.reply, replyRead: false, replyHidden: false });
    res.json({ reply: item.reply });
  } catch { res.status(500).json({ message: "No fue posible guardar la respuesta" }); }
}

export async function updateDishPhoto(req, res) {
  let session;
  try {
    if (!mongoose.isValidObjectId(req.params.id) || !validFile(req.file, true)) return res.status(400).json({ message: "Selecciona una foto JPG, PNG o WEBP de hasta 4 MB" });
    const dish = await Dish.findOne({ _id: req.params.id, provider: req.providerId });
    if (!dish) return res.status(404).json({ message: "Platillo no encontrado" });
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      dish.photo = await saveDocument(req.file, req.providerId, "fotoPlatillo", session);
      await dish.save({ session });
    });
    res.json({ ok: true, photo: dish.photo });
  } catch (e) { res.status(500).json({ message: "Error al guardar la foto" }); }
  finally { if (session) await session.endSession(); }
}

export async function getDishPhoto(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const dish = await Dish.findOne({ _id: req.params.id, provider: req.providerId }).select("photo");
    if (!dish?.photo) return res.status(404).end();
    const doc = await SecureDocument.findOne({ _id: dish.photo, provider: req.providerId, type: "fotoPlatillo" }).select("+content +iv +tag");
    if (!doc) return res.status(404).end();
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    res.type(doc.mime).send(decrypt(doc));
  } catch { res.status(500).end(); }
}
