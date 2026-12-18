import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  createOnlineRegistrationHandler,
  myOnlineRegistrationHandler,
  verifyEmailHandler,
} from "../controllers/online-registration.controller.js";
import { checkRegistrationHandler, createRegistrationHandler } from "../controllers/registration.controller.js";
import { requireAuth } from "../middleware/require-auth.js";

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many submissions. Please try again later." },
});

// The online form is public (no OTP login), so it gets its own, tighter
// limits per visitor.
const onlineRegistrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many submissions. Please try again in a few minutes." },
});

const emailCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again in a few minutes." },
});

export const registrationRouter = Router();

registrationRouter.post("/online", onlineRegistrationLimiter, createOnlineRegistrationHandler);
registrationRouter.get("/verify-email", emailCheckLimiter, verifyEmailHandler);
registrationRouter.get("/online/mine", requireAuth, myOnlineRegistrationHandler);

registrationRouter.post("/", requireAuth, registrationLimiter, createRegistrationHandler);
registrationRouter.get("/check", requireAuth, checkRegistrationHandler);
