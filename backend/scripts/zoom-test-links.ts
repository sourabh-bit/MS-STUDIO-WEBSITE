// Zoom-only test: reads the class meeting's settings and registers test
// people on it, printing their personal join links. Touches no student
// record and sends nothing (Zoom's own emails are off).
//
//   npx tsx scripts/zoom-test-links.ts             settings only
//   npx tsx scripts/zoom-test-links.ts --create    + two test links
//   npx tsx scripts/zoom-test-links.ts --create --count=5 --tag=dummy   five, dummy1..5@
//
// Cancel the test registrations afterwards on zoom.us: the meeting's page >
// Registration > Manage Attendees (View) > select them > Cancel Registration.
import { env } from "../src/config/env.js";
import { getMeeting, isZoomConfigured, registerBatch } from "../src/lib/zoom.js";

const main = async () => {
  if (!isZoomConfigured()) {
    throw new Error("Zoom is not set up in .env (ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, ZOOM_MEETING_ID).");
  }

  const meeting = await getMeeting();
  const s = meeting.settings ?? {};
  const approval = { 0: "Automatic (anyone who registers gets in)", 1: "Manual", 2: "OFF: registration not required" }[
    s.approval_type ?? 2
  ];

  console.log(`Meeting ${meeting.id}: "${meeting.topic}"`);
  console.log(`  starts ${meeting.start_time ?? "?"} (${meeting.timezone ?? "?"}), ${meeting.duration ?? "?"} min, type ${meeting.type}`);
  console.log(`  registration/approval: ${approval}`);
  console.log(`  waiting room: ${s.waiting_room ? "on" : "off"}`);
  console.log(`  join before host: ${s.join_before_host ? "ON" : "off"}`);
  console.log(`  Zoom emails to registrants: ${s.registrants_email_notification || s.registrants_confirmation_email ? "ON" : "off"}`);

  if (!process.argv.includes("--create")) {
    return;
  }

  if (s.approval_type !== 0 && s.approval_type !== 1) {
    throw new Error("Turn on Registration (Required) for the meeting first.");
  }

  const count = Math.min(30, Math.max(1, Number(process.argv.find((a) => a.startsWith("--count="))?.split("=")[1] ?? 2)));
  const tag = process.argv.find((a) => a.startsWith("--tag="))?.split("=")[1] ?? "zoomtest";
  const results = await registerBatch(
    Array.from({ length: count }, (_, i) => ({
      email: `${tag}${i + 1}@meerasakhrani.in`,
      firstName: "Test",
      lastName: `Student ${i + 1}`,
    })),
  );

  console.log("\nTest links (don't share them):");
  results.forEach((result, index) => console.log(`\n${index + 1}. ${result.email}\n   ${result.join_url}`));
  console.log(`\nMeeting ID for the stranger test: ${env.zoomMeetingId}`);
};

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
