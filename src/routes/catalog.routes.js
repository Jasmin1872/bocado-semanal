import { Router } from "express";
import { listCatalog, catalogImage } from "../controllers/catalog.controller.js";

const router = Router();
router.get("/", listCatalog);
router.get("/:kind/:id/image", catalogImage);

export default router;
