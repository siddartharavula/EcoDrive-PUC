
import express from "express";
import { register, login } from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/session", protect, (req, res) => {
  const { _id, name, email, role } = req.user;
  res.set("Cache-Control", "no-store").json({
    user: { id: _id, name, email, role: role || "user" },
    expiresAt: req.sessionExpiresAt,
  });
});

export default router;
