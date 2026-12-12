import express from "express";
import {
  signup,
  login,
  logout,
  updateProfile,
  updateUserDetails,
  deleteAccount,
  checkAuth,
} from "../controller/auth.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import arcjetProtection from "../middleware/arcjet.middileware.js";

const router = express.Router();

router.use(arcjetProtection);

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);

router.put("/update-profile", protectRoute, updateProfile);
router.put("/update-details", protectRoute, updateUserDetails);
router.delete("/delete-account", protectRoute, deleteAccount);
router.get("/check", protectRoute, checkAuth);

export default router;