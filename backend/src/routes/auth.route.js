import express from "express";
import {
  signup,
  login,
  logout,
  googleAuth,
  googleCallback,
  facebookAuth,
  facebookCallback,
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

// Social OAuth routes
router.get("/google", googleAuth);
router.get("/google/callback", googleCallback);
router.get("/facebook", facebookAuth);
router.get("/facebook/callback", facebookCallback);

router.put("/update-profile", protectRoute, updateProfile);
router.put("/update-details", protectRoute, updateUserDetails);
router.delete("/delete-account", protectRoute, deleteAccount);
router.get("/check", protectRoute, checkAuth);

export default router;