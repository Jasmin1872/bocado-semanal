import multer from "multer";

export const registrationFiles = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 4 }
}).fields([
  { name: "identificacion", maxCount: 1 },
  { name: "constanciaFiscal", maxCount: 1 },
  { name: "comprobanteDomicilio", maxCount: 1 },
  { name: "logo", maxCount: 1 }
]);

export const bankFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 }
}).single("estadoCuenta");

export const logoFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 }
}).single("logo");

export const dishPhotoFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 }
}).single("photo");

export function upload(middleware) {
  return (req, res, next) => middleware(req, res, (error) => {
    if (error) return res.status(400).json({ message: "No se pudieron recibir los archivos. El límite total es de 4 MB." });
    const files = req.file ? [req.file] : Object.values(req.files || {}).flat();
    if (files.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) return res.status(400).json({ message: "Los archivos no pueden superar 4 MB en conjunto." });
    next();
  });
}
