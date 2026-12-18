import type { NextFunction, Request, Response } from "express";

import { checkEmailAddress } from "../lib/email-check.js";
import { isHttpError } from "../lib/http-error.js";
import { startOnlineSession } from "../services/auth.service.js";
import type { AuthenticatedRequest } from "../middleware/require-auth.js";
import { createOnlineRegistration, getMyOnlineRegistration } from "../services/registration.service.js";
import { setSessionCookie } from "./auth.controller.js";

const text = (value: unknown) => (typeof value === "string" ? value : "");

// Public: the online masterclass registration form (no OTP). Saves the
// registration, then signs the browser in under the WhatsApp number so the
// student goes straight on to the payment page.
export const createOnlineRegistrationHandler = async (request: Request, response: Response, next: NextFunction) => {
  try {
    const body = (request.body ?? {}) as Record<string, unknown>;

    const registration = await createOnlineRegistration({
      name: text(body.name),
      whatsappNumber: text(body.whatsappNumber),
      email: text(body.email),
      country: text(body.country),
      state: text(body.state),
      city: text(body.city),
      instagramHandle: text(body.instagramHandle),
      wantsGstInvoice: body.wantsGstInvoice === true,
      billerName: text(body.billerName),
      gstin: text(body.gstin),
      address: text(body.address),
      courseName: text(body.courseName),
    });

    const { token, user } = await startOnlineSession({
      phone: registration.phone,
      name: registration.name,
      email: registration.email,
    });

    setSessionCookie(response, token);
    response.status(201).json({ id: registration.id, user });
  } catch (error) {
    if (isHttpError(error)) {
      response.status(error.statusCode).json({ message: error.message });
      return;
    }

    next(error);
  }
};

// Public: lets the form tell a student their email can't receive mail
// before they submit (the submit itself checks again).
export const verifyEmailHandler = async (request: Request, response: Response, next: NextFunction) => {
  try {
    const result = await checkEmailAddress(text(request.query.email));
    response.status(200).json(result.valid ? { valid: true } : { valid: false, message: result.message });
  } catch (error) {
    next(error);
  }
};

// Signed in: the student's saved registration for the current online batch.
export const myOnlineRegistrationHandler = async (
  request: AuthenticatedRequest,
  response: Response,
  next: NextFunction,
) => {
  try {
    const registration = await getMyOnlineRegistration(request.user?.phone ?? "");
    response.status(200).json({ registration });
  } catch (error) {
    next(error);
  }
};
