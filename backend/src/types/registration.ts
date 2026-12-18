export type RegistrationVariant = "online" | "offline";

export type CreateRegistrationInput = {
  name: string;
  phone: string;
  // Defaults to `phone` when not given.
  whatsappNumber?: string;
  email: string;
  city: string;
  // Free text outside India (province / region); an Indian state name inside.
  state: string;
  // Defaults to "India". PAN, state and GSTIN only apply to Indian buyers.
  country?: string;
  instagramHandle?: string;
  experienceMonths?: number;
  pan?: string;
  gstin?: string;
  // Only meaningful (and required) when gstin is present — who the GST
  // invoice should actually be billed to, and where it should be sent.
  billerName?: string;
  // Also the residential address (required) for buyers outside India.
  address?: string;
  postalCode?: string;
  courseName: string;
  variant: RegistrationVariant;
  amount: number;
};

// The online masterclass form — no OTP login, so the WhatsApp number is
// the student's identity. Only name, WhatsApp and email are required.
export type CreateOnlineRegistrationInput = {
  name: string;
  // E.164, e.g. "+919876543210".
  whatsappNumber: string;
  email: string;
  country?: string;
  state?: string;
  city?: string;
  instagramHandle?: string;
  wantsGstInvoice?: boolean;
  // Required together when wantsGstInvoice is on.
  billerName?: string;
  gstin?: string;
  address?: string;
  courseName: string;
};
