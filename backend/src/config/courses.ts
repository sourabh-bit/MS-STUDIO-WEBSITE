const readOptional = (key: string) => process.env[key]?.trim() || "";

const readAmount = (key: string, fallback: number) => {
  const parsed = Number(readOptional(key));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

// The online batch taking registrations right now. Each batch gets its own
// course name: registrations and payments are keyed on it, so a student
// who paid for an earlier batch is never told they're "already enrolled"
// in this one. Must match MASTERCLASS_DETAILS.courseName in
// frontend/src/lib/masterclass.ts.
export const CURRENT_ONLINE_COURSE_NAME = "Meera Sakhrani Online Masterclass - 3 Jan 2027";

// The batch before it (ended Nov 2026). Its students, payments and sheet
// tab stay exactly as they were.
export const PREVIOUS_ONLINE_COURSE_NAME = "Meera Sakhrani Online Masterclass";

// Server-side price list for the first (ADVANCE) payment of each course,
// keyed on courseName — the same key used across Registration and Payment.
// The frontend sends an amount too, but it's display state only: without
// this check, anyone could edit the request and pay ₹1 for a seat. Must
// stay in sync with MASTERCLASS_DETAILS / OFFLINE_MASTERCLASS_DETAILS in
// frontend/src/lib/masterclass.ts; the env overrides exist so a live ₹1
// gateway test doesn't need a code change on this side.
export const COURSE_ADVANCE_FEES: Record<string, number> = {
  // ₹15,000 + 18% GST.
  [CURRENT_ONLINE_COURSE_NAME]: readAmount("ONLINE_MASTERCLASS_FEE", 17700),
  "Meera Sakhrani Offline Masterclass": readAmount("OFFLINE_MASTERCLASS_ADVANCE", 100000),
};

// Manual on/off switch for the online masterclass, mirroring
// IS_ONLINE_REGISTRATION_OPEN in frontend/src/lib/masterclass.ts. While
// false the server refuses new online registrations and online payments,
// so a stale tab or a direct checkout link can't get around the closed
// page. Students who already paid are unaffected.
export const IS_ONLINE_REGISTRATION_OPEN = true;

export const ONLINE_REGISTRATION_CLOSED_MESSAGE =
  "Registrations for the online masterclass are closed right now. Please check back for the next batch.";

export const getCourseAdvanceFee = (courseName: string) => COURSE_ADVANCE_FEES[courseName];

// Each online batch gets its own tab in the online spreadsheet, created
// with its header row on the first registration. A course not listed here
// uses GOOGLE_SHEETS_ONLINE_TAB_NAME (the tab the earlier batch used).
// Google Sheets can't append to a tab whose name contains ":".
export const ONLINE_COURSE_SHEET_TABS: Record<string, string> = {
  [CURRENT_ONLINE_COURSE_NAME]:
    readOptional("GOOGLE_SHEETS_ONLINE_JAN_2027_TAB_NAME") || "2027 Online Registration - 3 Jan",
};

// Session details printed in the online masterclass's payment confirmation
// email. Must stay in sync with dateLabel / timeLabel / modeLabel in
// MASTERCLASS_DETAILS (frontend/src/lib/masterclass.ts) — update both
// whenever the next batch is scheduled.
export const ONLINE_CLASS_DETAILS = {
  dateLabel: "Sunday, 3 January 2027",
  timeLabel: "12:00 PM onwards (IST)",
  modeLabel: "Online (Live)",
  joiningNote: "Your link to join the live session will be shared with you on WhatsApp before the class begins.",
  supportWhatsApp: "919818793850",
} as const;

// Values for the approved WhatsApp template "masterclass_join_link" after
// {{1}} (the student's name): {{2}} date, {{3}} time, {{4}} joining note.
// Must match the number of variables in the approved template.
export const CLASS_LINK_TEMPLATE_VALUES = [
  "Sunday, 3 January 2027",
  "12:00 PM (IST)",
  "Please join 30 minutes before the class starts",
];
