import axios from "axios";

import type {
  OnlineRegistrationInput,
  OnlineRegistrationResponse,
  SavedOnlineRegistration,
  RegistrationInput,
  RegistrationResponse,
} from "@/types/registration";

const apiBaseUrl =
  import.meta.env.VITE_PAYMENT_API_BASE_URL?.trim() || "http://localhost:4000/api";

const registrationApi = axios.create({
  baseURL: apiBaseUrl,
  timeout: 20000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const getErrorMessage = (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : "Something went wrong. Please try again.";
  }

  const responseMessage =
    typeof error.response?.data === "object" &&
    error.response?.data !== null &&
    "message" in error.response.data
      ? String(error.response.data.message)
      : "";

  return responseMessage || error.message || "Something went wrong. Please try again.";
};

export const submitRegistration = async (payload: RegistrationInput) => {
  try {
    const response = await registrationApi.post<RegistrationResponse>("/registrations", payload);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export const checkRegistration = async (courseName: string, variant: "online" | "offline") => {
  try {
    const response = await registrationApi.get<{ registered: boolean }>("/registrations/check", {
      params: { courseName, variant },
    });
    return response.data.registered;
  } catch {
    // If the check itself fails (network blip, not logged in yet), fail
    // open to showing the form rather than silently blocking checkout.
    return false;
  }
};

// The online masterclass form (no OTP). On success the browser is signed in
// under the WhatsApp number, and the returned user goes into AuthContext.
export const submitOnlineRegistration = async (payload: OnlineRegistrationInput) => {
  try {
    const response = await registrationApi.post<OnlineRegistrationResponse>("/registrations/online", payload);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export type EmailCheck = { valid: true } | { valid: false; message: string };

// Whether the email's domain can receive mail. A failed check (network,
// rate limit) answers "valid" — the server checks again on submit anyway,
// so a hiccup here never blocks anyone.
export const verifyEmailAddress = async (email: string): Promise<EmailCheck> => {
  try {
    const response = await registrationApi.get<EmailCheck>("/registrations/verify-email", {
      params: { email },
      timeout: 10000,
    });
    return response.data;
  } catch {
    return { valid: true };
  }
};

// The signed-in student's saved registration for the current online batch,
// or null (none yet, not signed in, or the check failed — the form then
// simply opens empty).
export const getMyOnlineRegistration = async () => {
  try {
    const response = await registrationApi.get<{ registration: SavedOnlineRegistration | null }>(
      "/registrations/online/mine",
    );
    return response.data.registration;
  } catch {
    return null;
  }
};
