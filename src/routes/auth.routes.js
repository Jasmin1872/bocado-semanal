import { Router } from "express";
import { register, registerProvider, login, profile, updateProfile } from "../controllers/auth.controller.js";
import { auth } from "../middleware/auth.js";
import { registrationFiles, upload } from "../middleware/uploads.js";
const router = Router();

router.post("/register", register);
router.post("/register-provider", upload(registrationFiles), registerProvider);
router.post("/login", login);
router.get("/profile", auth, profile);
router.put("/profile", auth, updateProfile);
//

export default router;
