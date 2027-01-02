import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(currentDirectory, "../../");

dotenv.config({ path: path.join(backendRoot, ".env") });

const readRequired = (key: string) => {
  const value = process.env[key]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const readOptional = (key: string) => process.env[key]?.trim() || "";

const nodeEnv = readOptional("NODE_ENV") || "development";

// Which deployment this is: "production" (the live site), "staging" (the
// separate test deployment on Render/Vercel) or "development" (local).
// Separate from NODE_ENV on purpose: staging must run with
// NODE_ENV=production so cross-site cookies work between vercel.app and
// onrender.com, yet still be allowed test-only tools like the OTP bypass.
const appEnv = readOptional("APP_ENV") || (nodeEnv === "production" ? "production" : "development");

export const env = {
  nodeEnv,
  appEnv,
  // Extra browser origins allowed to call the API (comma-separated), on
  // top of FRONTEND_BASE_URL and the built-in list in server.ts — e.g. a
  // staging Vercel URL.
  extraAllowedOrigins: readOptional("ALLOWED_ORIGINS")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
  port: Number(readOptional("PORT") || 4000),
  mongodbUri: readRequired("MONGODB_URI"),
  mongodbDbName: readOptional("MONGODB_DB_NAME") || "meera_sakhrani",
  // Online-masterclass registrations live in their own database (shown as
  // a separate "folder" in MongoDB Atlas). Users, OTP challenges and the
  // payments ledger stay shared in the main database — one login works for
  // every class, and every ICICI transaction is looked up in one place.
  mongodbOnlineDbName: readOptional("MONGODB_ONLINE_DB_NAME") || "online_masterclass",
  authJwtSecret: readOptional("AUTH_JWT_SECRET"),
  authCookieName: readOptional("AUTH_COOKIE_NAME") || "ms_session",
  // Developer OTP bypass (see auth.service requestOtp): no SMS is sent and
  // the code is handed straight back to the login popup. Needs BOTH
  // OTP_DEV_MODE=true AND a non-live deployment (local, or APP_ENV=staging)
  // — either one alone keeps it off, so it can never switch on for real
  // customers by a single stray variable.
  otpDevMode:
    (readOptional("OTP_DEV_MODE") || "").toLowerCase() === "true" &&
    (nodeEnv !== "production" || appEnv === "staging"),
  smtpHost: readOptional("SMTP_HOST"),
  smtpPort: Number(readOptional("SMTP_PORT") || 587),
  smtpUser: readOptional("SMTP_USER"),
  smtpPass: readOptional("SMTP_PASS"),
  smtpFrom: readOptional("SMTP_FROM") || "Meera Sakhrani <no-reply@meerasakhrani.in>",
  resendApiKey: readOptional("RESEND_API_KEY"),
  resendFrom: readOptional("RESEND_FROM") || "Meera Sakhrani <no-reply@meerasakhrani.in>",
  msg91AuthKey: readOptional("MSG91_AUTH_KEY"),
  msg91OtpTemplateId: readOptional("MSG91_OTP_TEMPLATE_ID"),
  msg91Sender: readOptional("MSG91_SENDER") || "MEERAS",
  // MSG91 Email: login codes for students abroad whose SMS can't be
  // delivered (see auth.service requestOtp). The domain must be verified
  // in MSG91, and the template must use the {{name}} and {{otp}} variables.
  msg91EmailTemplateId: readOptional("MSG91_EMAIL_TEMPLATE_ID"),
  msg91EmailDomain: readOptional("MSG91_EMAIL_DOMAIN"),
  // Defaults to no-reply@<MSG91_EMAIL_DOMAIN>.
  msg91EmailFrom: readOptional("MSG91_EMAIL_FROM"),
  // OTP Widget's tokenAuth — deliberately NOT a VITE_ variable. It's
  // served to the frontend at runtime via /api/auth/widget/config instead
  // of being baked into the built JS bundle at compile time.
  msg91WidgetTokenAuth: readOptional("MSG91_WIDGET_TOKEN_AUTH"),

  // ICICI Orange PG (Direct Integration)
  frontendBaseUrl: readOptional("FRONTEND_BASE_URL") || "http://localhost:5173",
  iciciMerchantId: readOptional("ICICI_MERCHANT_ID"),
  iciciAggregatorId: readOptional("ICICI_AGGREGATOR_ID"),
  iciciSecretKey: readOptional("ICICI_SECRET_KEY"),
  iciciInitiateSaleUrl:
    readOptional("ICICI_INITIATE_SALE_URL") ||
    "https://pgpayuat.icicibank.com/tsp/pg/api/v2/initiateSale",
  iciciCommandUrl:
    readOptional("ICICI_COMMAND_URL") || "https://pgpayuat.icicibank.com/tsp/pg/api/command",
  iciciReturnUrl:
    readOptional("ICICI_RETURN_URL") || "http://localhost:4000/api/payments/return",
  adminApiKey: readOptional("ADMIN_API_KEY"),
  reconcileIntervalMs: Number(readOptional("RECONCILE_INTERVAL_MS") || 5 * 60 * 1000),
  reconcileStaleAfterMs: Number(readOptional("RECONCILE_STALE_AFTER_MS") || 2 * 60 * 1000),
  // Soft cutoff: past this, the sweep stops actively re-asking ICICI every
  // 5 minutes and marks the payment EXPIRED so the customer isn't left on
  // an indefinite pending page. Raised from the original 10 minutes after
  // a real transaction was still showing "Awaiting user action" at ICICI
  // well past that point — 10 minutes was cutting it off too eagerly.
  // Mirrors the frontend's own pending-page deadline.
  pendingExpiryMs: Number(readOptional("PENDING_EXPIRY_MS") || 15 * 60 * 1000),
  // EXPIRED isn't the end of the story: ICICI can still resolve a
  // transaction after we've stopped actively polling it, and a late ADVICE
  // webhook isn't guaranteed to arrive. The sweep keeps re-checking expired
  // payments (at the normal sweep cadence) for this long afterward, so a
  // late SUCCESS still gets caught and the customer still gets their
  // invoice automatically instead of silently falling through the cracks.
  expiredRecheckWindowMs: Number(readOptional("EXPIRED_RECHECK_WINDOW_MS") || 24 * 60 * 60 * 1000),

  // Google Sheets sync — optional. Left blank, the sheet-write calls just
  // no-op (see lib/sheets.ts), so registrations/payments still work fine
  // without it configured.
  googleSheetsClientEmail: readOptional("GOOGLE_SHEETS_CLIENT_EMAIL"),
  googleSheetsPrivateKey: readOptional("GOOGLE_SHEETS_PRIVATE_KEY"),
  googleSheetId: readOptional("GOOGLE_SHEET_ID"),
  // The tab name changes every cohort (e.g. "September_2026") — configurable
  // rather than hardcoded so a new month doesn't need a code change.
  googleSheetsTabName: readOptional("GOOGLE_SHEETS_TAB_NAME") || "Registrations",
  // Online-masterclass registrations get their own sheet, with columns
  // built for a single one-time payment rather than the offline
  // advance + installment ledger. Defaults to a separate tab inside the
  // same spreadsheet (created automatically on first write); point
  // GOOGLE_SHEETS_ONLINE_SHEET_ID at a different spreadsheet to keep them
  // in a completely separate file instead.
  googleSheetsOnlineSheetId: readOptional("GOOGLE_SHEETS_ONLINE_SHEET_ID") || readOptional("GOOGLE_SHEET_ID"),
  googleSheetsOnlineTabName: readOptional("GOOGLE_SHEETS_ONLINE_TAB_NAME") || "Online_Masterclass",
  // "Register Interest" sign-ups get a tab per class, side by side in one
  // spreadsheet (the online one the team works from, unless set), created
  // on first write. Rename per season (e.g. "2028 Offline Interest") to
  // start a fresh list; the old tab stays as it is.
  googleSheetsInterestSheetId:
    readOptional("GOOGLE_SHEETS_INTEREST_SHEET_ID") ||
    readOptional("GOOGLE_SHEETS_ONLINE_SHEET_ID") ||
    readOptional("GOOGLE_SHEET_ID"),
  googleSheetsOfflineInterestTabName:
    readOptional("GOOGLE_SHEETS_OFFLINE_INTEREST_TAB_NAME") || "2027 Offline Interest",
  googleSheetsOnlineInterestTabName:
    readOptional("GOOGLE_SHEETS_ONLINE_INTEREST_TAB_NAME") || "2027 Online Interest",
  // Google Drive folder every issued invoice PDF is copied into, named
  // "<Student name> - <Invoice No>.pdf" (see lib/drive.ts). Left blank, nothing is
  // uploaded and invoices are only emailed, as before.
  //
  // How the server signs in to Drive:
  // - A Shared Drive folder (Google Workspace): share it with the
  //   GOOGLE_SHEETS_CLIENT_EMAIL service account as Content manager. No
  //   other setting needed.
  // - A folder in an ordinary Gmail account's My Drive: a service account
  //   can't own files there (Google gives it no storage), so set
  //   GOOGLE_DRIVE_CLIENT_ID / _CLIENT_SECRET / _REFRESH_TOKEN for that
  //   Gmail account (scripts/get-drive-refresh-token.ts prints the token).
  googleDriveInvoiceFolderId: readOptional("GOOGLE_DRIVE_INVOICE_FOLDER_ID"),
  googleDriveClientId: readOptional("GOOGLE_DRIVE_CLIENT_ID"),
  googleDriveClientSecret: readOptional("GOOGLE_DRIVE_CLIENT_SECRET"),
  googleDriveRefreshToken: readOptional("GOOGLE_DRIVE_REFRESH_TOKEN"),
  // How often invoices whose Drive upload failed are uploaded again.
  driveRetryIntervalMs: Number(readOptional("DRIVE_RETRY_INTERVAL_MS") || 15 * 60 * 1000),
  // How often the sheets are checked against the database and anything
  // missing or out of date is fixed (see services/sheet-sync.service.ts).
  // On by default only on the live site — a staging or local server may
  // point at a different database than the sheet it writes to. "0" turns
  // it off; any other value turns it on at that interval.
  sheetSyncIntervalMs: Number(
    readOptional("SHEET_SYNC_INTERVAL_MS") || (appEnv === "production" ? 10 * 60 * 1000 : 0),
  ),
  // Personal class links (services/class-link.service.ts): every paid online
  // student is registered on the Zoom meeting through a Server-to-Server
  // OAuth app, which gives each one their own join link, and that link is
  // sent on WhatsApp (Meta Cloud API, approved template) and by email.
  zoomAccountId: readOptional("ZOOM_ACCOUNT_ID"),
  zoomClientId: readOptional("ZOOM_CLIENT_ID"),
  zoomClientSecret: readOptional("ZOOM_CLIENT_SECRET"),
  zoomMeetingId: readOptional("ZOOM_MEETING_ID").replace(/\D/g, ""),
  whatsappPhoneNumberId: readOptional("WHATSAPP_PHONE_NUMBER_ID"),
  whatsappAccessToken: readOptional("WHATSAPP_ACCESS_TOKEN"),
  whatsappTemplateName: readOptional("WHATSAPP_TEMPLATE_NAME") || "masterclass_join_link",
  whatsappTemplateLanguage: readOptional("WHATSAPP_TEMPLATE_LANGUAGE") || "en",
  whatsappGraphVersion: readOptional("WHATSAPP_GRAPH_VERSION") || "v23.0",
  // Webhook for delivery receipts (sent / delivered / read / failed).
  whatsappWebhookVerifyToken: readOptional("WHATSAPP_WEBHOOK_VERIFY_TOKEN"),
  whatsappAppSecret: readOptional("WHATSAPP_APP_SECRET"),
  // The link students get is ours (…/api/join/<token>), which redirects to
  // their Zoom link: it can be tracked, and replaced if one is leaked.
  classLinkBaseUrl: (readOptional("CLASS_LINK_BASE_URL") || "https://api.meerasakhrani.in/api/join").replace(/\/+$/, ""),
  // Off until the bulk send has gone out; then "true" makes every new
  // payment get its link straight away.
  classLinkAutoSend: readOptional("CLASS_LINK_AUTO_SEND").toLowerCase() === "true",
};
