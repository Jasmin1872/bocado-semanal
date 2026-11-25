import { Router } from "express";
import jwt from "jsonwebtoken";
import { auth } from "../middleware/auth.js";
import { sendContact, listContacts, replyContact, resolveContact, myContactReplies, readContactReply, hideContactReply } from "../controllers/contact.controller.js";

const router = Router();
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header) return next();
  if (!header.startsWith("Bearer ") || !process.env.JWT_SECRET) return res.status(401).json({ message: "Sesión inválida." });
  try { req.userId = jwt.verify(header.slice(7), process.env.JWT_SECRET).id; return next(); }
  catch { return res.status(401).json({ message: "Sesión inválida." }); }
}
router.post("/", optionalAuth, sendContact);
router.get("/mine", auth, myContactReplies);
router.put("/:id/read", auth, readContactReply);
router.put("/:id/hide-reply", auth, hideContactReply);
router.get("/", auth, listContacts);
router.put("/:id/reply", auth, replyContact);
router.put("/:id/resolve", auth, resolveContact);
export default router;