import type { AuthUser } from "./auth";

export type RegistrationInput = {
  name: string;
  phone: string;
  // Same as `phone` unless the student entered a different WhatsApp number.
  whatsappNumber?: string;
  email: string;
  city: string;
  state: string;
  country: string;
  instagramHandle?: string;
  experienceMonths?: number;
  // India only — omitted for international registrations.
  pan?: string;
  gstin?: string;
  // Only sent (and required) when a GST invoice was requested.
  billerName?: string;
  // GST billing address in India; residential address (required) abroad.
  address?: string;
  // International registrations only.
  postalCode?: string;
  courseName: string;
  variant: "online" | "offline";
  amount: number;
};

export type RegistrationResponse = {
  id: string;
};

export type OnlineRegistrationInput = {
  name: string;
  // E.164 ("+919876543210") — must be a WhatsApp number.
  whatsappNumber: string;
  email: string;
  country?: string;
  state?: string;
  city?: string;
  instagramHandle?: string;
  wantsGstInvoice: boolean;
  billerName?: string;
  gstin?: string;
  address?: string;
  courseName: string;
};

export type OnlineRegistrationResponse = {
  id: string;
  user: AuthUser;
};

// A student's saved online registration (GET /registrations/online/mine).
export type SavedOnlineRegistration = {
  name: string;
  whatsappNumber: string;
  email: string;
  country: string;
  state: string;
  city: string;
  instagramHandle: string;
  wantsGstInvoice: boolean;
  billerName: string;
  gstin: string;
  address: string;
  paymentStatus: string;
};
