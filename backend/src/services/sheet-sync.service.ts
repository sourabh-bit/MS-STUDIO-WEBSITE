import { connectToDatabase } from "../db/connect.js";
import { logger } from "../lib/logger.js";
import { CLASS_VARIANTS } from "../db/class-databases.js";
import {
  syncInterestSheet,
  syncOnlineSheet,
  type InterestSheetEntry,
  type OnlineSheetEntry,
  type SheetSyncResult,
} from "../lib/sheets.js";
import { interestModelFor } from "../models/Interest.js";
import { OnlineRegistration } from "../models/OnlineRegistration.js";

// Rebuilds every online student's sheet row from the database and hands
// them to lib/sheets.ts, which adds whoever is missing and corrects payment
// columns that disagree. Real incident behind it: a paid online student never
// reached the sheet because both of her live sheet writes failed — the
// sheet is what the team works from, so it must never be allowed to drift.

type RegistrationRecord = {
  createdAt: Date;
  name: string;
  phone: string;
  whatsappNumber?: string;
  email: string;
  city?: string;
  state?: string;
  country?: string;
  instagramHandle?: string;
  experienceMonths?: number | null;
  courseName: string;
  pan?: string;
  gstin?: string;
  billerName?: string;
  address?: string;
  postalCode?: string;
  amount?: number;
  paymentStatus?: string;
  amountPaid?: number;
  merchantTxnNo?: string;
  bankTxnId?: string;
  paidAt?: Date | null;
  invoiceNo?: string;
};

const onlineEntries = async (): Promise<OnlineSheetEntry[]> => {
  const registrations = await OnlineRegistration.find({}).sort({ createdAt: 1 }).lean<RegistrationRecord[]>();

  // Real incident: a student registered as +1 (Canada), then again as +91
  // (India) with the same digits, and paid on the second. Payments carry only
  // the national number, so the paid status landed on one registration and
  // the other stayed REGISTERED — and the two kept overwriting one sheet row.
  // An unpaid registration whose national number has a paid one on the same
  // course is that student's duplicate: leave it out, and let the paid one
  // use its row.
  const nationalKey = (registration: RegistrationRecord) =>
    `${registration.courseName}::${String(registration.phone).replace(/\D/g, "").slice(-10)}`;
  const paidByKey = new Map<string, RegistrationRecord>();
  for (const registration of registrations) {
    if (registration.paymentStatus === "PAID") paidByKey.set(nationalKey(registration), registration);
  }
  const altPhones = new Map<RegistrationRecord, string[]>();
  const kept = registrations.filter((registration) => {
    const paid = paidByKey.get(nationalKey(registration));
    if (!paid || paid === registration || registration.paymentStatus === "PAID") return true;
    altPhones.set(paid, [...(altPhones.get(paid) ?? []), registration.phone]);
    return false;
  });

  return kept.map((registration) => {
    const isPaid = registration.paymentStatus === "PAID";

    return {
      altPhones: altPhones.get(registration),
      createdAt: registration.createdAt,
      name: registration.name,
      phone: registration.phone,
      whatsappNumber: registration.whatsappNumber,
      email: registration.email,
      city: registration.city || "",
      // lib/sheets.ts folds the country into State on tabs with no Country
      // column.
      state: registration.state || "",
      country: registration.country || "",
      invoiceNo: registration.invoiceNo || "",
      instagramHandle: registration.instagramHandle,
      experienceMonths: registration.experienceMonths,
      courseName: registration.courseName,
      pan: registration.pan || "",
      gstin: registration.gstin || "",
      billerName: registration.billerName || "",
      billingAddress: [registration.address, registration.postalCode].filter(Boolean).join(", "),
      advanceAmount: isPaid && registration.amountPaid ? registration.amountPaid : registration.amount || 0,
      paymentStatus: registration.paymentStatus || "REGISTERED",
      merchantTxnNo: registration.merchantTxnNo,
      bankTxnId: registration.bankTxnId,
      paidAt: registration.paidAt,
    };
  });
};

const report = (label: string, result: SheetSyncResult | null, dryRun: boolean) => {
  if (result && (result.added.length > 0 || result.updated.length > 0)) {
    logger.warn(`${dryRun ? "[dry run] Would fix" : "Fixed"} ${label}: rows it was missing or had out of date.`, result);
  }
};

export const syncSheetsWithDatabase = async ({ dryRun = false } = {}) => {
  await connectToDatabase();

  const online = await syncOnlineSheet(await onlineEntries(), dryRun);
  report("the online sheet", online, dryRun);

  // "Register Interest" sign-ups, one tab per class. One failing must not
  // stop the other.
  const interests: Partial<Record<string, SheetSyncResult | null>> = {};

  for (const variant of CLASS_VARIANTS) {
    try {
      const entries = await interestModelFor(variant).find({}).sort({ createdAt: 1 }).lean<InterestSheetEntry[]>();
      interests[variant] = await syncInterestSheet(variant, entries, dryRun);
      report(`the ${variant} interest sheet`, interests[variant] ?? null, dryRun);
    } catch (error) {
      logger.error(`Syncing the ${variant} interest sheet failed.`, {
        message: error instanceof Error ? error.message : "unknown error",
      });
      interests[variant] = null;
    }
  }

  return { online, interests };
};
