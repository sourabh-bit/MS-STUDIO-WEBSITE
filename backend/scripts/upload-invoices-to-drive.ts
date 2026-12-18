// Uploads to the Google Drive invoice folder every invoice issued since a
// date that isn't there yet (the server's own retry job only looks back 7
// days). Safe to run again: files already in the folder are not duplicated.
// Run with: npx tsx scripts/upload-invoices-to-drive.ts 2026-12-01
import { isDriveConfigured } from "../src/lib/drive.js";
import { uploadMissingInvoicesToDrive } from "../src/services/payment.service.js";

const main = async () => {
  if (!isDriveConfigured()) {
    throw new Error("Set GOOGLE_DRIVE_INVOICE_FOLDER_ID (and the Drive sign-in settings) in backend/.env first.");
  }

  const since = new Date(process.argv[2] || Date.now() - 7 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(since.getTime())) {
    throw new Error("Give the start date as YYYY-MM-DD.");
  }

  let total = 0;

  // Each pass handles up to 25 invoices per class; repeat until none are left.
  for (;;) {
    const { checked, uploaded } = await uploadMissingInvoicesToDrive({ since });
    total += uploaded;

    if (checked === 0 || uploaded === 0) {
      break;
    }
  }

  console.log(`Uploaded ${total} invoice(s) issued since ${since.toISOString().slice(0, 10)}.`);
};

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
