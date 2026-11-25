import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { customerRatings, saveRating } from "../controllers/rating.controller.js";

const router = Router();
router.use(auth);
router.get("/mine", customerRatings);
router.put("/:providerId", saveRating);

export default router;
