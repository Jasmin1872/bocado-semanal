import Menu from "../models/Menu.js";
import Provider from "../models/Provider.js";
import Dish from "../models/Dish.js";
import SecureDocument from "../models/SecureDocument.js";
import Rating from "../models/Rating.js";
import mongoose from "mongoose";
import { decrypt } from "./secureFiles.js";
import { currentMenus } from "./menuDates.js";

export async function listCatalog(req, res) {
  try {
    const menus = await Menu.find(currentMenus())
      .select("provider week dishes price")
      .populate({ path: "dishes", select: "name description ingredients price available provider photo" })
      .sort({ createdAt: -1 })
      .lean();
    const providerIds = [...new Set(menus.map((menu) => String(menu.provider)))];
    const providers = await Provider.find({ _id: { $in: providerIds }, reviewStatus: "aprobado" })
      .select("nombreNegocio descripcionNegocio domicilio.ciudad domicilio.estado logo")
      .lean();
    const ratings = await Rating.aggregate([{ $match: { provider: { $in: providers.map((provider) => provider._id) } } }, { $group: { _id: "$provider", average: { $avg: "$stars" }, count: { $sum: 1 } } }]);

    const items = providers.map((provider) => ({
      id: String(provider._id),
      name: provider.nombreNegocio,
      hasLogo: Boolean(provider.logo),
      logoVersion: provider.logo ? String(provider.logo) : undefined,
      description: provider.descripcionNegocio,
      city: provider.domicilio?.ciudad || "",
      state: provider.domicilio?.estado || "",
      rating: Math.round((ratings.find((rating) => String(rating._id) === String(provider._id))?.average || 0) * 10) / 10,
      ratingCount: ratings.find((rating) => String(rating._id) === String(provider._id))?.count || 0,
      menus: menus.filter((menu) => String(menu.provider) === String(provider._id)).map((menu) => ({
        id: String(menu._id),
        week: menu.week,
        price: menu.price,
        complete: menu.dishes.length >= 3 && menu.dishes.every((dish) => dish && dish.available && String(dish.provider) === String(provider._id)),
        dishes: menu.dishes.filter((dish) => dish && dish.available && String(dish.provider) === String(provider._id)).map((dish) => ({
          id: String(dish._id),
          name: dish.name,
          description: dish.description,
          ingredients: dish.ingredients || "",
          price: dish.price,
          hasPhoto: Boolean(dish.photo),
          photoVersion: dish.photo ? String(dish.photo) : undefined
        }))
      }))
    }));
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "No fue posible consultar los menús" });
  }
}

export async function catalogImage(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const published = currentMenus();
    let providerId, documentId, type;
    if (req.params.kind === "providers") {
      const profile = await Provider.findOne({ _id: req.params.id, reviewStatus: "aprobado" }).select("logo");
      if (!profile?.logo || !mongoose.isValidObjectId(profile.logo) || !await Menu.exists({ ...published, provider: profile._id })) return res.status(404).end();
      providerId = profile._id; documentId = profile.logo; type = "logo";
    } else if (req.params.kind === "dishes") {
      const dish = await Dish.findOne({ _id: req.params.id, available: true });
      if (!dish?.photo || !await Provider.exists({ _id: dish.provider, reviewStatus: "aprobado" }) || !await Menu.exists({ ...published, provider: dish.provider, dishes: dish._id })) return res.status(404).end();
      providerId = dish.provider; documentId = dish.photo; type = "fotoPlatillo";
    } else return res.status(404).end();
    const doc = await SecureDocument.findOne({ _id: documentId, provider: providerId, type }).select("+content +iv +tag");
    if (!doc) return res.status(404).end();
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Cache-Control", "public, max-age=0, must-revalidate");
    res.type(doc.mime).send(decrypt(doc));
  } catch { res.status(500).end(); }
}
