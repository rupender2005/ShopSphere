const express = require("express");

const router = express.Router();

const { protect } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const rateLimit = require("../middleware/rateLimit.middleware");

const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resetPasswordParamsSchema,
  googleLoginSchema,
  verifyResetOtpSchema,
} = require("../validators/auth.validator");

const {
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  googleLogin,
  verifyResetOtp,
} = require("../controllers/auth.controller");

// Register User
router.post("/register", rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), validate(registerSchema), register);

// Login User
router.post("/login", rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), validate(loginSchema), login);

// Google Login / Register
router.post("/google", rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }), validate(googleLoginSchema), googleLogin);

// Logout User
router.post("/logout", protect, logout);

// Get Logged In User
router.get("/me", protect, getMe);

// Forgot Password
router.post("/forgot-password", rateLimit({ limit: 5, windowMs: 60 * 60 * 1000 }), validate(forgotPasswordSchema), forgotPassword);

// Verify password reset OTP
router.post("/verify-reset-otp", rateLimit({ limit: 5, windowMs: 15 * 60 * 1000 }), validate(verifyResetOtpSchema), verifyResetOtp);

// Reset Password
router.put(
  "/reset-password/:token",
  rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 }),
  validate(resetPasswordParamsSchema, "params"),
  validate(resetPasswordSchema),
  resetPassword,
);

module.exports = router;
