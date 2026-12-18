import type { CookieOptions, NextFunction, Request, Response } from "express";

import { env } from "../config/env.js";
import { toClassVariant } from "../db/class-databases.js";
import { isHttpError } from "../lib/http-error.js";
import { SESSION_TTL_SECONDS, verifySessionToken } from "../lib/jwt.js";
import { getUserById, requestOtp, verifyOtp, verifyWidgetLogin } from "../services/auth.service.js";

const getCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.nodeEnv === "production",
  sameSite: env.nodeEnv === "production" ? "none" : "lax",
  path: "/",
});

// Signs the browser in (see startOnlineSession) — same cookie as an OTP login.
export const setSessionCookie = (response: Response, token: string) => {
  response.cookie(env.authCookieName, token, {
    ...getCookieOptions(),
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
};

const respondWithAuthError = (error: unknown, response: Response): boolean => {
  if (isHttpError(error)) {
    response.status(error.statusCode).json({ message: error.message });
    return true;
  }

  return false;
};

export const requestOtpHandler = async (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  try {
    const { name, mobile, email, variant, channel } = request.body as Record<string, unknown>;

    if (
      !name ||
      typeof name !== "string" ||
      !mobile ||
      typeof mobile !== "string" ||
      !email ||
      typeof email !== "string"
    ) {
      response
        .status(400)
        .json({ message: "Enter your name, mobile number and email." });
      return;
    }

    const result = await requestOtp({
      name,
      mobile,
      email,
      variant: toClassVariant(variant),
      channel: channel === "email" ? "email" : "phone",
    });
    response.status(200).json({
      sent: true,
      expiresInSeconds: result.expiresInSeconds,
      devCode: result.devCode,
    });
  } catch (error) {
    if (respondWithAuthError(error, response)) {
      return;
    }

    next(error);
  }
};

export const verifyOtpHandler = async (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  try {
    const { mobile, code, variant } = request.body as Record<string, unknown>;

    if (!mobile || typeof mobile !== "string" || !code || typeof code !== "string") {
      response.status(400).json({ message: "Enter the code sent to you." });
      return;
    }

    const { token, user } = await verifyOtp(mobile, code, toClassVariant(variant));

    response.cookie(env.authCookieName, token, {
      ...getCookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
    response.status(200).json({ user });
  } catch (error) {
    if (respondWithAuthError(error, response)) {
      return;
    }

    next(error);
  }
};

export const verifyWidgetHandler = async (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  try {
    const { accessToken, name, email, mobile, variant } = request.body as Record<string, unknown>;

    if (!accessToken || typeof accessToken !== "string") {
      response.status(400).json({ message: "Missing OTP verification token." });
      return;
    }

    if (!name || typeof name !== "string" || !email || typeof email !== "string") {
      response.status(400).json({ message: "Enter your name and email." });
      return;
    }

    const { token, user } = await verifyWidgetLogin(
      accessToken,
      name,
      email,
      toClassVariant(variant),
      typeof mobile === "string" ? mobile : "",
    );

    response.cookie(env.authCookieName, token, {
      ...getCookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
    response.status(200).json({ user });
  } catch (error) {
    if (respondWithAuthError(error, response)) {
      return;
    }

    next(error);
  }
};

// Serves the widget's tokenAuth at runtime instead of it being baked into
// the built JS bundle at compile time. This is not full secrecy — the
// widget SDK is client-side by design, so the value is still visible in
// the browser's network tab once fetched — but it keeps it out of static
// build artifacts and source control, and lets it be rotated without a
// frontend redeploy.
export const widgetConfigHandler = (_request: Request, response: Response) => {
  if (!env.msg91WidgetTokenAuth) {
    response.status(501).json({ message: "MSG91 widget is not configured." });
    return;
  }

  response.status(200).json({ tokenAuth: env.msg91WidgetTokenAuth });
};

// Lets the frontend decide whether to show the developer OTP tools. Purely
// a UI hint — the bypass itself is enforced server-side in requestOtp.
export const devModeHandler = (_request: Request, response: Response) => {
  response.status(200).json({ otpDevMode: env.otpDevMode });
};

export const meHandler = async (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  try {
    const token = request.cookies?.[env.authCookieName];
    const payload = token ? verifySessionToken(token) : null;

    if (!payload) {
      response.status(200).json({ user: null });
      return;
    }

    const user = await getUserById(payload.userId, payload.variant ?? "offline");
    response.status(200).json({ user });
  } catch (error) {
    next(error);
  }
};

export const logoutHandler = (_request: Request, response: Response) => {
  response.clearCookie(env.authCookieName, getCookieOptions());
  response.status(200).json({ ok: true });
};
