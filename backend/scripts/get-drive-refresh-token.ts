// One-time setup for copying invoices into a folder in an ordinary Gmail
// account's My Drive (a Shared Drive folder doesn't need this — see env.ts).
//
// 1. In Google Cloud Console (same project as the Sheets service account):
//    enable the Google Drive API, then create an OAuth client ID of type
//    "Desktop app". Put its ID and secret in backend/.env as
//    GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET.
// 2. Run: npx tsx scripts/get-drive-refresh-token.ts
// 3. Open the printed link, sign in as the Gmail account that owns the
//    invoice folder, and allow access.
// 4. Copy the printed GOOGLE_DRIVE_REFRESH_TOKEN into backend/.env and the
//    Render environment.
import http from "node:http";

import { OAuth2Client } from "google-auth-library";

import { env } from "../src/config/env.js";

const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/oauth2callback`;

const main = async () => {
  if (!env.googleDriveClientId || !env.googleDriveClientSecret) {
    throw new Error("Set GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in backend/.env first.");
  }

  const client = new OAuth2Client(env.googleDriveClientId, env.googleDriveClientSecret, REDIRECT_URI);
  const authUrl = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive"],
  });

  console.log("\nOpen this link and sign in as the account that owns the invoice folder:\n");
  console.log(authUrl, "\n");

  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((request, response) => {
      const url = new URL(request.url ?? "/", REDIRECT_URI);
      const value = url.searchParams.get("code");

      response.end(value ? "Done — you can close this tab and go back to the terminal." : "No code received.");
      server.close();

      if (value) {
        resolve(value);
      } else {
        reject(new Error(url.searchParams.get("error") || "No authorisation code received."));
      }
    });

    server.listen(PORT, "127.0.0.1");
  });

  const { tokens } = await client.getToken(code);

  if (!tokens.refresh_token) {
    throw new Error("Google returned no refresh token. Remove this app's access at myaccount.google.com/permissions and run again.");
  }

  console.log("\nAdd this to backend/.env and to the Render environment:\n");
  console.log(`GOOGLE_DRIVE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
