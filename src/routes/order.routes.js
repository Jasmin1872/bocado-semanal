import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { createOrder, customerOrders, readOrderStatus } from "../controllers/order.controller.js";
const router = Router();
router.use(auth);
router.get("/", customerOrders);
router.put("/:id/status-read", readOrderStatus);
router.post("/", createOrder);
export default router;
