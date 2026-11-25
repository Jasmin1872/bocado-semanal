import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { simulateCheckout, checkoutResult, checkoutQuote } from "../controllers/checkout.controller.js";
const router = Router();
router.post("/simulate", auth, simulateCheckout);
router.get("/result/:id", auth, checkoutResult);
router.post("/quote", auth, checkoutQuote);
export default router;