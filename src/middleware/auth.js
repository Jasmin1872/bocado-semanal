 import jwt from "jsonwebtoken";

export function auth(req, res, next) {
    if (!process.env.JWT_SECRET) {
        return res.status(503).json({ message: "La autenticación aún no está configurada" });
    }
    const header = req.headers.authorization || "";

    const token = header.startsWith("Bearer ")
        ? header.slice(7)
        : null;

    if (!token) {
        return res.status(401).json({
            message: "Token requerido"
        });
    }

    try {
        const payload = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.userId = payload.id;

        next();

    } catch (e) {
        return res.status(401).json({
            message: "Token inválido"
        });
    }
}
