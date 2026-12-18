import { connectToDatabase } from "../db/connect.js";
import { HttpError } from "../lib/http-error.js";
import { isValidGstin } from "../lib/gstin.js";
import { isValidPan } from "../lib/pan.js";
import { detectContactChannel, isIndianPhone, isValidEmail, normaliseContact } from "../lib/otp.js";
import { checkEmailAddress } from "../lib/email-check.js";
import { appendOnlineRegistrationRow, appendRegistrationRow } from "../lib/sheets.js";
import { isTestPhone } from "../lib/test-phones.js";
import {
  CURRENT_ONLINE_COURSE_NAME,
  getCourseAdvanceFee,
  IS_ONLINE_REGISTRATION_OPEN,
  ONLINE_REGISTRATION_CLOSED_MESSAGE,
} from "../config/courses.js";
import { getSecondInstallmentTotal } from "../config/installment.js";
import { OnlineRegistration } from "../models/OnlineRegistration.js";
import { Registration } from "../models/Registration.js";
import type {
  CreateOnlineRegistrationInput,
  CreateRegistrationInput,
  RegistrationVariant,
} from "../types/registration.js";

// Online registrations live in their own database (see OnlineRegistration);
// offline ones stay where they've always been.
export const registrationModelFor = (variant: RegistrationVariant): typeof Registration =>
  variant === "online" ? OnlineRegistration : Registration;

const isDuplicateKeyError = (error: unknown) =>
  Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000);

export const createRegistration = async (input: CreateRegistrationInput) => {
  if (input.variant === "online" && !IS_ONLINE_REGISTRATION_OPEN && !isTestPhone(input.phone)) {
    throw new HttpError(403, ONLINE_REGISTRATION_CLOSED_MESSAGE);
  }

  await connectToDatabase();

  const name = input.name.trim();

  if (name.length < 2) {
    throw new HttpError(400, "Enter your full name.");
  }

  if (detectContactChannel(input.phone) !== "phone") {
    throw new HttpError(400, "Enter a valid 10-digit mobile number.");
  }

  const phone = normaliseContact(input.phone, "phone");

  // Optional — falls back to the verified mobile.
  const rawWhatsapp = input.whatsappNumber?.trim() || "";

  if (rawWhatsapp && detectContactChannel(rawWhatsapp) !== "phone") {
    throw new HttpError(400, "Enter a valid WhatsApp number.");
  }

  const whatsappNumber = rawWhatsapp ? normaliseContact(rawWhatsapp, "phone") : phone;
  const email = input.email.trim().toLowerCase();

  if (!isValidEmail(email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }

  const instagramHandle = input.instagramHandle?.trim() || "";

  const city = input.city.trim();

  if (!city) {
    throw new HttpError(400, "Enter your city.");
  }

  // International students (US, Canada, Bangladesh, Nepal…) have no Indian
  // state, PAN or GSTIN — those are only asked for, and required, in India.
  const country = input.country?.trim() || "India";
  const isIndia = country.toLowerCase() === "india";
  const state = input.state.trim();

  if (isIndia && !state) {
    throw new HttpError(400, "Select your state.");
  }

  // PAN is mandatory only for someone in India on an Indian (+91) number.
  // In India on a foreign number it's optional, but still checked if given.
  const isPanRequired = isIndia && isIndianPhone(phone);
  const pan = isIndia ? (input.pan ?? "").trim().toUpperCase() : "";

  if ((isPanRequired || pan) && !isValidPan(pan)) {
    throw new HttpError(400, "Enter a valid 10-character PAN (e.g. ABCDE1234F).");
  }

  const experienceMonths =
    input.experienceMonths === undefined || input.experienceMonths === null
      ? null
      : Number(input.experienceMonths);

  if (experienceMonths !== null && (!Number.isFinite(experienceMonths) || experienceMonths < 0)) {
    throw new HttpError(400, "Enter a valid number of months.");
  }

  const gstin = isIndia ? input.gstin?.trim().toUpperCase() || "" : "";

  if (gstin && !isValidGstin(gstin)) {
    throw new HttpError(400, "Enter a valid 15-character GSTIN.");
  }

  // Biller name and address are only asked for (and shown) once the GST
  // toggle is on — without them a GST invoice can't legally be issued, so
  // they're required together with a GSTIN rather than each optional on
  // their own.
  const billerName = input.billerName?.trim() || "";
  // Outside India this is the (required) residential address instead.
  const address = input.address?.trim() || "";
  const postalCode = isIndia ? "" : input.postalCode?.trim() || "";

  if (!isIndia && !address) {
    throw new HttpError(400, "Enter your full address.");
  }

  if (gstin && !billerName) {
    throw new HttpError(400, "Enter the name the GST invoice should be billed to.");
  }

  if (gstin && !address) {
    throw new HttpError(400, "Enter the billing address for the GST invoice.");
  }

  if (!input.courseName.trim() || !Number.isFinite(input.amount) || input.amount <= 0) {
    throw new HttpError(400, "Missing course details.");
  }

  const courseName = input.courseName.trim();
  const variant: RegistrationVariant = input.variant === "online" ? "online" : "offline";

  const details = {
    name,
    phone,
    whatsappNumber,
    email,
    city,
    state,
    country,
    postalCode,
    instagramHandle,
    experienceMonths,
    pan,
    hasGstin: Boolean(gstin),
    gstin,
    billerName,
    address,
    courseName,
    variant,
    amount: input.amount,
  };

  // One registration per person per course. A double-submit or a second
  // tab shouldn't create a duplicate record (or a duplicate sheet row) —
  // re-submitting just refreshes the details already on file.
  const Model = registrationModelFor(variant);

  const updateExisting = async () => {
    const existing = await Model.findOne({ phone, courseName, variant });

    if (!existing) {
      return null;
    }

    existing.set(details);
    await existing.save();
    return { id: String(existing._id) };
  };

  const updated = await updateExisting();

  if (updated) {
    return updated;
  }

  let registration;

  try {
    registration = await Model.create(details);
  } catch (error) {
    // Lost a race against a simultaneous submission for the same person
    // (the online collection's unique index caught it) — the other one
    // already created the record and its sheet row, so just update it.
    if (isDuplicateKeyError(error)) {
      const raced = await updateExisting();

      if (raced) {
        return raced;
      }
    }

    throw error;
  }

  // Not awaited — never let a Sheets outage (or its retries) hold up a
  // registration. It never throws, and the periodic sheet sync catches
  // anything it still misses.
  void appendRegistrationRow({
    name,
    phone,
    whatsappNumber,
    email,
    city,
    // The sheets have no Country column — fold it into State for anyone
    // outside India so the row still says where they're from.
    state: isIndia ? state : [state, country].filter(Boolean).join(", "),
    billerName,
    courseName,
    variant,
    advanceAmount: input.amount,
    pan,
    gstin,
    secondInstallmentTotal: getSecondInstallmentTotal(courseName),
    instagramHandle,
    experienceMonths,
    billingAddress: [address, postalCode].filter(Boolean).join(", "),
  });

  return { id: String(registration._id) };
};

// The online masterclass form (no OTP login). Only name, WhatsApp number
// and email are required; country, state, city and Instagram are optional,
// and a GST invoice needs the name on the invoice, the GSTIN and the
// billing address together. The WhatsApp number is the student's identity
// from here on: their payment, invoice and sheet row are all keyed on it.
export const createOnlineRegistration = async (input: CreateOnlineRegistrationInput) => {
  const phoneForGate = input.whatsappNumber.trim();

  if (!IS_ONLINE_REGISTRATION_OPEN && !isTestPhone(phoneForGate)) {
    throw new HttpError(403, ONLINE_REGISTRATION_CLOSED_MESSAGE);
  }

  // Only the batch currently open — never a stale tab's old course name.
  const courseName = input.courseName.trim();

  if (courseName !== CURRENT_ONLINE_COURSE_NAME) {
    throw new HttpError(409, "This class has been updated. Please refresh the page and try again.");
  }

  const amount = getCourseAdvanceFee(courseName);

  if (amount === undefined) {
    throw new HttpError(400, "Unknown course. Please refresh the page and try again.");
  }

  const name = input.name.trim().replace(/\s+/g, " ");

  if (name.length < 2) {
    throw new HttpError(400, "Enter your full name.");
  }

  if (!phoneForGate || detectContactChannel(phoneForGate) !== "phone") {
    throw new HttpError(400, "Enter a valid WhatsApp number, with the right country code.");
  }

  const phone = normaliseContact(phoneForGate, "phone");

  const emailCheck = await checkEmailAddress(input.email);

  if (!emailCheck.valid) {
    throw new HttpError(400, emailCheck.message);
  }

  const email = emailCheck.email;
  const country = input.country?.trim() || "";
  const state = input.state?.trim() || "";
  const city = input.city?.trim() || "";
  const instagramHandle = input.instagramHandle?.trim() || "";

  const wantsGstInvoice = Boolean(input.wantsGstInvoice);
  const gstin = wantsGstInvoice ? input.gstin?.trim().toUpperCase() || "" : "";
  const billerName = wantsGstInvoice ? input.billerName?.trim() || "" : "";
  const address = wantsGstInvoice ? input.address?.trim() || "" : "";

  if (wantsGstInvoice) {
    if (!billerName) {
      throw new HttpError(400, "Enter the name the GST invoice should be issued in.");
    }

    if (!isValidGstin(gstin)) {
      throw new HttpError(400, "Enter a valid 15-character GSTIN (e.g. 07ABCDE1234F1Z5).");
    }

    if (!address) {
      throw new HttpError(400, "Enter the billing address for the GST invoice.");
    }
  }

  await connectToDatabase();

  const details = {
    name,
    phone,
    whatsappNumber: phone,
    email,
    city,
    state,
    // Left blank, the invoice treats them as being in India.
    country: country || "India",
    postalCode: "",
    instagramHandle,
    experienceMonths: null,
    pan: "",
    hasGstin: Boolean(gstin),
    gstin,
    billerName,
    address,
    courseName,
    variant: "online" as const,
    amount,
  };

  const Model = OnlineRegistration;

  // One registration per WhatsApp number per batch. Filling the form in
  // again (a second tab, coming back later) refreshes the details on file
  // and never touches where their payment stands.
  let registration = await Model.findOne({ phone, courseName });

  if (registration) {
    registration.set(details);
    await registration.save();
  } else {
    try {
      registration = await Model.create(details);
    } catch (error) {
      // Lost a race against a simultaneous submission for the same number.
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      registration = await Model.findOne({ phone, courseName });

      if (!registration) {
        throw error;
      }

      registration.set(details);
      await registration.save();
    }
  }

  // Not awaited, like every sheet write: it never throws, and the periodic
  // sheet sync adds the row if every retry here fails.
  void appendOnlineRegistrationRow({
    createdAt: registration.createdAt as Date,
    name,
    phone,
    whatsappNumber: phone,
    email,
    city,
    state,
    country: details.country,
    instagramHandle,
    courseName,
    pan: "",
    gstin,
    billerName,
    billingAddress: address,
    advanceAmount: amount,
    paymentStatus: (registration.paymentStatus as string) || "REGISTERED",
    merchantTxnNo: (registration.merchantTxnNo as string) || "",
    bankTxnId: (registration.bankTxnId as string) || "",
    paidAt: (registration.paidAt as Date | null) ?? null,
    invoiceNo: (registration.invoiceNo as string) || "",
  });

  return { id: String(registration._id), phone, name, email, amount, courseName };
};

// Keyed on phone (the OTP-verified identity) rather than a stored userId,
// since Registration predates any link to the User model — phone is
// already the thing we trust as "this specific person."
export const hasRegistered = async (
  phone: string,
  courseName: string,
  variant: RegistrationVariant,
) => {
  await connectToDatabase();

  if (detectContactChannel(phone) !== "phone") {
    return false;
  }

  // Team test numbers always get the registration form (lib/test-phones.ts).
  if (isTestPhone(phone)) {
    return false;
  }

  const normalisedPhone = normaliseContact(phone, "phone");

  const existing = await registrationModelFor(variant).findOne({
    phone: normalisedPhone,
    courseName: courseName.trim(),
    variant,
  });

  return Boolean(existing);
};

// The signed-in student's registration for the online batch now open, so a
// returning student isn't asked to fill the form in again (and the form, if
// they do open it, starts with everything they saved). Null if none.
export const getMyOnlineRegistration = async (rawPhone: string) => {
  if (!rawPhone || detectContactChannel(rawPhone) !== "phone") {
    return null;
  }

  await connectToDatabase();

  const registration = await OnlineRegistration.findOne({
    phone: normaliseContact(rawPhone, "phone"),
    courseName: CURRENT_ONLINE_COURSE_NAME,
  }).lean<Record<string, unknown>>();

  if (!registration) {
    return null;
  }

  const text = (key: string) => (typeof registration[key] === "string" ? (registration[key] as string) : "");

  return {
    name: text("name"),
    whatsappNumber: text("whatsappNumber") || text("phone"),
    email: text("email"),
    country: text("country"),
    state: text("state"),
    city: text("city"),
    instagramHandle: text("instagramHandle"),
    wantsGstInvoice: Boolean(registration.hasGstin),
    billerName: text("billerName"),
    gstin: text("gstin"),
    address: text("address"),
    paymentStatus: text("paymentStatus") || "REGISTERED",
  };
};
