// Sends every paid online student their personal Zoom link, on WhatsApp and
// by email (see src/services/class-link.service.ts).
//
// Dry run by default: checks the Zoom meeting and the settings, and counts
// who would be registered and messaged. Changes nothing.
//
//   npx tsx scripts/send-class-links.ts                     check only
//   npx tsx scripts/send-class-links.ts --only=98XXXXXXXX --allow-unpaid --apply
//                                                           test on one number
//   npx tsx scripts/send-class-links.ts --apply             send to everyone
//   npx tsx scripts/send-class-links.ts --status            who got it, who opened it
//   npx tsx scripts/send-class-links.ts --test-to=98XXXXXXXX,97XXXXXXXX
//                                                           test send to any numbers (not students)
//
// Other flags: --no-whatsapp, --no-email, --resend (send again to people who
// already got it), --course="<course name>".
// Safe to run again: it only does what is still missing.
import { CURRENT_ONLINE_COURSE_NAME } from "../src/config/courses.js";
import { env } from "../src/config/env.js";
import { connectToDatabase } from "../src/db/connect.js";
import { isEmailConfigured } from "../src/lib/mailer.js";
import { isTestPhone } from "../src/lib/test-phones.js";
import { isWhatsAppConfigured } from "../src/lib/whatsapp.js";
import { getMeeting, isZoomConfigured } from "../src/lib/zoom.js";
import { OnlineRegistration } from "../src/models/OnlineRegistration.js";
import { deliverClassLinks, sendTestClassLink } from "../src/services/class-link.service.js";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

const courseName = value("course") || CURRENT_ONLINE_COURSE_NAME;

const checkSetup = async () => {
  console.log(`Course: ${courseName}\n`);
  let ok = true;

  if (!isZoomConfigured()) {
    console.log("✗ Zoom: not set up (ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, ZOOM_MEETING_ID).");
    ok = false;
  } else {
    try {
      const meeting = await getMeeting();
      const s = meeting.settings ?? {};
      console.log(`✓ Zoom meeting ${meeting.id}: "${meeting.topic}", starts ${meeting.start_time ?? "?"} (${meeting.timezone ?? "?"})`);

      if (meeting.type !== 2 && meeting.type !== 8) {
        console.log("  ✗ It must be a scheduled meeting (not instant or recurring with no fixed time).");
        ok = false;
      }

      if (s.approval_type === 2 || s.approval_type === undefined) {
        console.log("  ✗ Registration is off. Turn on Registration > Required in the meeting settings.");
        ok = false;
      } else if (s.approval_type === 0) {
        console.log("  ! Approval is Automatic: anyone who finds the meeting's registration page gets in. Set it to Manual.");
      } else {
        console.log("  ✓ Registration on, approval Manual (only the students we add get in).");
      }

      console.log(`  ✓ Waiting room ${s.waiting_room ? "on (the host admits each student)" : "off (students join straight in)"}`);
      console.log(`  ${s.join_before_host ? "!" : "✓"} Join before host ${s.join_before_host ? "on (recommended off)" : "off"}`);
    } catch (error) {
      console.log(`✗ Zoom: ${error instanceof Error ? error.message : error}`);
      ok = false;
    }
  }

  console.log(
    isWhatsAppConfigured()
      ? `✓ WhatsApp: template "${env.whatsappTemplateName}" (${env.whatsappTemplateLanguage}), Graph ${env.whatsappGraphVersion}`
      : "✗ WhatsApp: not set up (WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN).",
  );
  console.log(isEmailConfigured() ? "✓ Email: Resend" : "✗ Email: not set up (RESEND_API_KEY).");
  console.log(`  Students' links look like: ${env.classLinkBaseUrl}/<token>`);
  console.log(`  New payments get their link automatically: ${env.classLinkAutoSend ? "yes" : "no (CLASS_LINK_AUTO_SEND)"}\n`);

  return ok;
};

const showStatus = async () => {
  const everyone = await OnlineRegistration.find({ courseName, paymentStatus: "PAID" })
    .sort({ createdAt: 1 })
    .lean<
      {
        name: string;
        phone: string;
        zoomJoinUrl?: string;
        linkWhatsAppSentAt?: Date;
        linkWhatsAppStatus?: string;
        linkWhatsAppError?: string;
        linkEmailSentAt?: Date;
        linkEmailError?: string;
        linkOpenCount?: number;
      }[]
    >();

  const paid = everyone.filter((s) => !isTestPhone(s.phone));
  const count = (test: (s: (typeof paid)[number]) => boolean) => paid.filter(test).length;
  const statuses = new Map<string, number>();
  paid.forEach((s) => s.linkWhatsAppStatus && statuses.set(s.linkWhatsAppStatus, (statuses.get(s.linkWhatsAppStatus) ?? 0) + 1));

  console.log(`Paid students: ${paid.length}`);
  console.log(`  Zoom link made:     ${count((s) => Boolean(s.zoomJoinUrl))}`);
  console.log(`  WhatsApp sent:      ${count((s) => Boolean(s.linkWhatsAppSentAt))}  ${[...statuses].map(([k, v]) => `${k} ${v}`).join(", ")}`);
  console.log(`  Email sent:         ${count((s) => Boolean(s.linkEmailSentAt))}`);
  console.log(`  Opened their link:  ${count((s) => (s.linkOpenCount ?? 0) > 0)}`);

  const problems = paid.filter(
    (s) => !s.zoomJoinUrl || s.linkWhatsAppError || s.linkEmailError || s.linkWhatsAppStatus === "failed" || !s.linkWhatsAppSentAt,
  );

  if (problems.length > 0) {
    console.log(`\nNeeds attention (${problems.length}):`);
    problems.forEach((s) =>
      console.log(
        `  - ${s.name} (${s.phone}): ${[
          !s.zoomJoinUrl && "no Zoom link yet",
          !s.linkWhatsAppSentAt && !s.linkWhatsAppError && "WhatsApp not sent yet",
          s.linkWhatsAppError,
          s.linkEmailError,
          s.linkEmailSentAt ? "email sent" : "",
        ]
          .filter(Boolean)
          .join("; ")}`,
      ),
    );
  }
};

const main = async () => {
  await connectToDatabase();

  // Test send to any numbers, kept apart from the students:
  //   --test-to=98XXXXXXXX,97XXXXXXXX [--test-name="Test Student"]
  const testTo = value("test-to");

  if (testTo) {
    if (!isZoomConfigured() || !isWhatsAppConfigured()) {
      throw new Error("Zoom and WhatsApp must both be set up in .env for a test send.");
    }

    const numbers = testTo.split(",").map((n) => n.trim()).filter(Boolean);
    const baseName = value("test-name") || "Test Student";

    for (const [index, number] of numbers.entries()) {
      const name = numbers.length > 1 ? `${baseName} ${index + 1}` : baseName;

      try {
        const result = await sendTestClassLink({ phone: number, name });
        console.log(`${result.ok ? "✓" : "✗"} ${result.phone} (${name}): ${result.ok ? "WhatsApp sent" : result.error}\n   ${result.link}`);
      } catch (error) {
        console.log(`✗ ${number}: ${error instanceof Error ? error.message : error}`);
      }
    }

    return;
  }

  if (flag("status")) {
    await showStatus();
    return;
  }

  const apply = flag("apply");
  const setupOk = await checkSetup();

  if (apply && !setupOk) {
    console.log("Fix the setup above first. Nothing was sent.");
    process.exitCode = 1;
    return;
  }

  const report = await deliverClassLinks({
    courseName,
    onlyPhone: value("only"),
    includeUnpaid: flag("allow-unpaid"),
    dryRun: !apply,
    whatsapp: !flag("no-whatsapp"),
    email: !flag("no-email"),
    resend: flag("resend"),
    onProgress: (line) => console.log(`  ${line}`),
  });

  console.log(apply ? "\nDone.\n" : "\nDRY RUN: nothing was changed. Pass --apply to send.\n");
  console.log(`Students:        ${report.students}`);
  console.log(`Zoom links:      ${apply ? `${report.zoomRegistered.length} made` : `${report.zoomToRegister} to make`}${report.zoomFailed.length ? `, ${report.zoomFailed.length} failed` : ""}`);
  console.log(`WhatsApp:        ${apply ? `${report.whatsappSent.length} sent` : `${report.whatsappToSend} to send`}${report.whatsappFailed.length ? `, ${report.whatsappFailed.length} failed` : ""}`);
  console.log(`Email:           ${apply ? `${report.emailSent.length} sent` : `${report.emailToSend} to send`}${report.emailFailed.length ? `, ${report.emailFailed.length} failed` : ""}`);
  report.notes.forEach((note) => console.log(`Note: ${note}`));

  const failures = [...report.zoomFailed, ...report.whatsappFailed, ...report.emailFailed];

  if (failures.length > 0) {
    console.log("\nFailed:");
    failures.forEach((failure) => console.log(`  - ${failure}`));
    process.exitCode = 1;
  }
};

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
