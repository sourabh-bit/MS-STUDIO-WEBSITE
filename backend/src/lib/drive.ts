import axios from "axios";
import { JWT, OAuth2Client } from "google-auth-library";

import { env } from "../config/env.js";
import { logger } from "./logger.js";

// Copies each invoice PDF into one Google Drive folder, named
// "<Student name> - <Invoice No>.pdf" (e.g. "Priya Sharma - MSB-B2C-042.pdf",
// or "Priya Sharma (Priya Studio) - MSB-B2C-043.pdf" when a GST invoice is
// in another name), so the team can find any invoice by the student's name. See env.ts for
// the two ways the server can be given access to the folder.

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const FILES_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const RETRY_DELAYS_MS = [2000, 5000, 15000];

const usesOAuth = () =>
  Boolean(env.googleDriveClientId && env.googleDriveClientSecret && env.googleDriveRefreshToken);

export const isDriveConfigured = () =>
  Boolean(
    env.googleDriveInvoiceFolderId &&
      (usesOAuth() || (env.googleSheetsClientEmail && env.googleSheetsPrivateKey)),
  );

let authClient: JWT | OAuth2Client | null = null;

const getAuthClient = () => {
  if (authClient) {
    return authClient;
  }

  if (usesOAuth()) {
    const client = new OAuth2Client(env.googleDriveClientId, env.googleDriveClientSecret);
    client.setCredentials({ refresh_token: env.googleDriveRefreshToken });
    authClient = client;
  } else {
    authClient = new JWT({
      email: env.googleSheetsClientEmail,
      key: env.googleSheetsPrivateKey.replace(/\\n/g, "\n"),
      scopes: [DRIVE_SCOPE],
    });
  }

  return authClient;
};

const authHeader = async () => {
  const { token } = await getAuthClient().getAccessToken();

  if (!token) {
    throw new Error("Google Drive did not return an access token.");
  }

  return { Authorization: `Bearer ${token}` };
};

// Windows/Drive-unfriendly characters out; the invoice number's "/" becomes
// "-" so "MSB-B2C/042" stays readable as "MSB-B2C-042".
const cleanPart = (value: string) =>
  value
    .replace(/\//g, "-")
    .replace(/[<>:"\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export const invoiceFileName = (buyerName: string, invoiceNo: string) =>
  `${cleanPart(buyerName) || "Unknown"} - ${cleanPart(invoiceNo)}.pdf`;

const escapeQuery = (value: string) => value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// A retry after an upload that actually went through (but timed out on our
// side) must not leave the same invoice in the folder twice.
const findExisting = async (fileName: string) => {
  const response = await axios.get<{ files?: { id: string }[] }>(FILES_URL, {
    headers: await authHeader(),
    timeout: 20000,
    params: {
      q: `name = '${escapeQuery(fileName)}' and '${escapeQuery(env.googleDriveInvoiceFolderId)}' in parents and trashed = false`,
      fields: "files(id)",
      pageSize: 1,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    },
  });

  return response.data.files?.[0]?.id ?? null;
};

const upload = async (fileName: string, pdf: Buffer) => {
  const boundary = `invoice-${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: "application/pdf",
    parents: [env.googleDriveInvoiceFolderId],
  });

  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
    ),
    pdf,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const response = await axios.post<{ id: string }>(UPLOAD_URL, body, {
    headers: {
      ...(await authHeader()),
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    params: { uploadType: "multipart", supportsAllDrives: true, fields: "id" },
    timeout: 60000,
    maxBodyLength: Infinity,
  });

  return response.data.id;
};

const describeError = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string } } | undefined;
    return data?.error?.message || error.message;
  }

  return error instanceof Error ? error.message : "unknown error";
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Returns the Drive file id. Throws once every retry has failed — callers
// decide whether that matters (the invoice email never waits on it).
export const uploadInvoiceToDrive = async (fileName: string, pdf: Buffer) => {
  if (!isDriveConfigured()) {
    throw new Error("Google Drive invoice folder is not configured.");
  }

  for (let attempt = 0; ; attempt += 1) {
    try {
      const existingId = await findExisting(fileName);

      if (existingId) {
        return existingId;
      }

      return await upload(fileName, pdf);
    } catch (error) {
      const message = describeError(error);

      // Not worth retrying: Google gives service accounts no storage of
      // their own, so a My Drive folder needs the OAuth settings instead.
      if (/storage quota/i.test(message)) {
        throw new Error(
          `${message} — the invoice folder is in a personal My Drive. Use a Shared Drive folder, or set GOOGLE_DRIVE_CLIENT_ID / _CLIENT_SECRET / _REFRESH_TOKEN.`,
        );
      }

      if (attempt >= RETRY_DELAYS_MS.length) {
        throw new Error(message);
      }

      logger.warn("Uploading invoice to Google Drive failed — retrying.", { fileName, attempt: attempt + 1, message });
      await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
};
