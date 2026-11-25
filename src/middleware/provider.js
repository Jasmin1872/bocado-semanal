import User from "../models/User.js";
import Provider from "../models/Provider.js";

export async function provider(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user || user.role !== "proveedor") {
      return res.status(403).json({ message: "Acceso exclusivo para proveedores" });
    }

    const profile = await Provider.findOne({ usuario: req.userId }).select("+datosBancarios.contenido +datosBancarios.estadoCuenta");
    if (!profile) {
      return res.status(404).json({ message: "Perfil de proveedor no encontrado" });
    }

    if (profile.reviewStatus !== "aprobado") return res.status(403).json({ message: "Tu cuenta de proveedor aún no ha sido aprobada." });
    req.providerId = profile._id;
    req.bankReady = Boolean(profile.datosBancarios?.contenido && profile.datosBancarios?.estadoCuenta);
    next();
  } catch (e) {
    res.status(500).json({ message: "Error del servidor" });
  }
}
