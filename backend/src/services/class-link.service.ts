import crypto from "node:crypto";

import { CLASS_LINK_TEMPLATE_VALUES, CURRENT_ONLINE_COURSE_NAME, ONLINE_CLASS_DETAILS } from "../config/courses.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { isEmailConfigured, sendClassLinkEmail } from "../lib/mailer.js";
import { isTestPhone } from "../lib/test-phones.js";
import { isWhatsAppConfigured, sendClassLinkTemplate } from "../lib/whatsapp.js";
import { isZoomConfigured, registerBatch } from "../lib/zoom.js";
import { OnlineRegistration } from "../models/OnlineRegistration.js";
import { ClassLinkTest } from "../models/ClassLinkTest.js";

// Personal class links for the online masterclass.
//
// 1. Every paid student is registered on the Zoom meeting (ZOOM_MEETING_ID),
//    which gives each one their own join link, under their own name.
// 2. Each gets a short link of ours (…/api/join/<token>) that redirects to
//    it, sent on WhatsApp (approved template) and by email.
// Every step is recorded on the registration, so running it again only
// does what is still missing: no one is registered or messaged twice
// (unless resend is asked for).

type StudentRecord = {
  _id: unknown;
  name: string;
  phone: string;
  email?: string;
  courseName: string;
  paymentStatus: string;
  createdAt?: Date;
  zoomRegistrantId?: string;
  zoomJoinUrl?: string;
  zoomEmail?: string;
  joinToken?: string;
  linkWhatsAppSentAt?: Date;
  linkEmailSentAt?: Date;
};

export type DeliverOptions = {
  courseName?: string;
  // Only the registration(s) with this phone number (last 10 digits).
  onlyPhone?: string;
  // With onlyPhone: also someone who hasn't paid (for a test send).
  includeUnpaid?: boolean;
  dryRun?: boolean;
  whatsapp?: boolean;
  email?: boolean;
  // Send again to people who already got it.
  resend?: boolean;
  onProgress?: (line: string) => void;
};

export type DeliverReport = {
  students: number;
  zoomToRegister: number;
  zoomRegistered: string[];
  zoomFailed: string[];
  whatsappToSend: number;
  whatsappSent: string[];
  whatsappFailed: string[];
  emailToSend: number;
  emailSent: string[];
  emailFailed: string[];
  notes: string[];
};

export const joinLinkFor = (token: string) => `${env.classLinkBaseUrl}/${token}`;

const digitsOf = (value: string) => String(value || "").replace(/\D/g, "");
const label = (student: StudentRecord) => `${student.name} (${student.phone})`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const newToken = () => crypto.randomBytes(9).toString("base64url");

const splitName = (name: string) => {
  const parts = name.replace(/\s+/g, " ").trim().split(" ");
  return { firstName: parts[0] || "Student", lastName: parts.slice(1).join(" ") };
};

const normalName = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase();

// Two students with the same name would look identical in Zoom, so only
// then the name gets the last 4 digits of their phone: "Priya Sharma (4821)".
const zoomNameFor = (student: StudentRecord, nameCounts: Map<string, number>) => {
  const { firstName, lastName } = splitName(student.name);

  if ((nameCounts.get(normalName(student.name)) ?? 0) < 2) {
    return { firstName, lastName };
  }

  const tag = `(${digitsOf(student.phone).slice(-4)})`;
  return { firstName, lastName: lastName ? `${lastName} ${tag}` : tag };
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Zoom keeps one registrant per email, so two students who typed the same
// email (or none that looks valid) each get a distinct one. Zoom sends no
// email itself (confirmation emails are off), so the address only has to be
// unique: a +tag keeps it deliverable anyway.
const assignZoomEmails = (everyone: StudentRecord[]) => {
  const owner = new Map<string, string>();
  const assigned = new Map<string, string>();

  for (const student of everyone) {
    if (student.zoomEmail) {
      owner.set(student.zoomEmail, digitsOf(student.phone));
      assigned.set(String(student._id), student.zoomEmail);
    }
  }

  for (const student of everyone) {
    if (assigned.has(String(student._id))) {
      continue;
    }

    const digits = digitsOf(student.phone);
    let email = String(student.email || "").trim().toLowerCase();

    if (!/^[^\s@+]+(\+[^\s@]*)?@[^\s@]+\.[^\s@]+$/.test(email)) {
      email = `student${digits}@meerasakhrani.in`;
    }

    const taken = owner.get(email);

    if (taken && taken !== digits) {
      const [local, domain] = email.split("@");
      email = `${local}+${digits.slice(-6)}@${domain}`;
    }

    owner.set(email, digits);
    assigned.set(String(student._id), email);
  }

  return assigned;
};

export const deliverClassLinks = async (options: DeliverOptions = {}): Promise<DeliverReport> => {
  const courseName = options.courseName ?? CURRENT_ONLINE_COURSE_NAME;
  const dryRun = options.dryRun ?? true;
  const progress = options.onProgress ?? (() => undefined);
  const report: DeliverReport = {
    students: 0,
    zoomToRegister: 0,
    zoomRegistered: [],
    zoomFailed: [],
    whatsappToSend: 0,
    whatsappSent: [],
    whatsappFailed: [],
    emailToSend: 0,
    emailSent: [],
    emailFailed: [],
    notes: [],
  };

  if (options.includeUnpaid && !options.onlyPhone) {
    throw new Error("includeUnpaid is only allowed together with onlyPhone (a test send).");
  }

  const onlyDigits = options.onlyPhone ? digitsOf(options.onlyPhone).slice(-10) : "";
  const allPaid = await OnlineRegistration.find({ courseName, paymentStatus: "PAID" })
    .sort({ createdAt: 1 })
    .lean<StudentRecord[]>();

  let students: StudentRecord[];

  if (onlyDigits) {
    students = await OnlineRegistration.find({
      courseName,
      phone: new RegExp(`${escapeRegExp(onlyDigits)}$`),
      ...(options.includeUnpaid ? {} : { paymentStatus: "PAID" }),
    }).lean<StudentRecord[]>();
  } else {
    students = allPaid.filter((student) => !isTestPhone(student.phone));
  }

  report.students = students.length;

  if (students.length === 0) {
    report.notes.push(onlyDigits ? `No ${options.includeUnpaid ? "" : "paid "}registration found for ${onlyDigits}.` : "No paid students.");
    return report;
  }

  // Seed with every paid student (in a fixed order) so each one always gets
  // the same Zoom email, whoever is being processed in this run.
  const everyone = [...allPaid, ...students.filter((s) => s.paymentStatus !== "PAID")];
  const zoomEmails = assignZoomEmails(everyone);
  const nameCounts = new Map<string, number>();
  everyone.forEach((s) => nameCounts.set(normalName(s.name), (nameCounts.get(normalName(s.name)) ?? 0) + 1));

  // 1. Zoom registration.
  const needZoom = students.filter((student) => !student.zoomJoinUrl);
  report.zoomToRegister = needZoom.length;

  if (needZoom.length > 0 && !dryRun) {
    if (!isZoomConfigured()) {
      throw new Error("Zoom is not set up: ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET and ZOOM_MEETING_ID are needed.");
    }

    for (let start = 0; start < needZoom.length; start += 30) {
      const batch = needZoom.slice(start, start + 30);

      try {
        const results = await registerBatch(
          batch.map((student) => ({
            email: zoomEmails.get(String(student._id)) as string,
            ...zoomNameFor(student, nameCounts),
          })),
        );
        const byEmail = new Map(results.map((result) => [result.email.toLowerCase(), result]));

        for (const student of batch) {
          const zoomEmail = zoomEmails.get(String(student._id)) as string;
          const result = byEmail.get(zoomEmail);

          if (!result?.join_url) {
            report.zoomFailed.push(`${label(student)}: Zoom returned no link`);
            continue;
          }

          student.zoomJoinUrl = result.join_url;
          student.zoomRegistrantId = result.registrant_id;
          student.zoomEmail = zoomEmail;
          await OnlineRegistration.updateOne(
            { _id: student._id },
            { $set: { zoomJoinUrl: result.join_url, zoomRegistrantId: result.registrant_id, zoomEmail } },
          );
          report.zoomRegistered.push(label(student));
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown error";
        batch.forEach((student) => report.zoomFailed.push(`${label(student)}: ${message}`));
      }

      progress(`Zoom: ${Math.min(start + 30, needZoom.length)}/${needZoom.length} registered`);
    }
  }

  // 2. Our short link.
  if (!dryRun) {
    for (const student of students) {
      if (student.zoomJoinUrl && !student.joinToken) {
        student.joinToken = newToken();
        await OnlineRegistration.updateOne({ _id: student._id }, { $set: { joinToken: student.joinToken } });
      }
    }
  }

  // In a dry run, count everyone who will have a link once Zoom is done.
  const ready = (student: StudentRecord) => (dryRun ? true : Boolean(student.zoomJoinUrl && student.joinToken));

  // 3. WhatsApp.
  if (options.whatsapp) {
    const toSend = students.filter((student) => ready(student) && (options.resend || !student.linkWhatsAppSentAt));
    report.whatsappToSend = toSend.length;

    if (toSend.length > 0 && !dryRun) {
      if (!isWhatsAppConfigured()) {
        throw new Error("WhatsApp is not set up: WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN are needed.");
      }

      for (const [index, student] of toSend.entries()) {
        try {
          const messageId = await sendClassLinkTemplate({
            phone: student.phone,
            name: student.name,
            token: student.joinToken as string,
            extraParams: CLASS_LINK_TEMPLATE_VALUES,
          });
          await OnlineRegistration.updateOne(
            { _id: student._id },
            {
              $set: { linkWhatsAppSentAt: new Date(), linkWhatsAppMessageId: messageId, linkWhatsAppStatus: "accepted" },
              $unset: { linkWhatsAppError: "" },
            },
          );
          report.whatsappSent.push(label(student));
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown error";
          await OnlineRegistration.updateOne({ _id: student._id }, { $set: { linkWhatsAppError: message } });
          report.whatsappFailed.push(`${label(student)}: ${message}`);
        }

        if ((index + 1) % 10 === 0 || index + 1 === toSend.length) {
          progress(`WhatsApp: ${index + 1}/${toSend.length}`);
        }

        await sleep(120);
      }
    }
  }

  // 4. Email (backup).
  if (options.email) {
    const toSend = students.filter(
      (student) => ready(student) && student.email && (options.resend || !student.linkEmailSentAt),
    );
    report.emailToSend = toSend.length;

    if (toSend.length > 0 && !dryRun) {
      if (!isEmailConfigured()) {
        throw new Error("Email is not set up: RESEND_API_KEY is needed.");
      }

      for (const [index, student] of toSend.entries()) {
        try {
          await sendClassLinkEmail(student.email as string, {
            customerName: student.name,
            joinUrl: joinLinkFor(student.joinToken as string),
            courseName,
            dateLabel: ONLINE_CLASS_DETAILS.dateLabel,
            timeLabel: "12:00 PM to 6:00 PM (IST)",
            supportWhatsApp: ONLINE_CLASS_DETAILS.supportWhatsApp,
          });
          await OnlineRegistration.updateOne(
            { _id: student._id },
            { $set: { linkEmailSentAt: new Date() }, $unset: { linkEmailError: "" } },
          );
          report.emailSent.push(label(student));
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown error";
          await OnlineRegistration.updateOne({ _id: student._id }, { $set: { linkEmailError: message } });
          report.emailFailed.push(`${label(student)}: ${message}`);
        }

        if ((index + 1) % 10 === 0 || index + 1 === toSend.length) {
          progress(`Email: ${index + 1}/${toSend.length}`);
        }

        // Resend's default limit is a few requests a second.
        await sleep(600);
      }
    }
  }

  return report;
};

// After the bulk send (CLASS_LINK_AUTO_SEND=true), a student who pays later
// gets their link straight away. Best effort: never affects the payment.
export const deliverClassLinkAfterPayment = async (courseName: string, mobile: string) => {
  if (!env.classLinkAutoSend || courseName !== CURRENT_ONLINE_COURSE_NAME || !isZoomConfigured()) {
    return;
  }

  try {
    const report = await deliverClassLinks({
      courseName,
      onlyPhone: mobile,
      dryRun: false,
      whatsapp: isWhatsAppConfigured(),
      email: isEmailConfigured(),
    });
    const failures = [...report.zoomFailed, ...report.whatsappFailed, ...report.emailFailed];

    if (failures.length > 0) {
      logger.error("Sending a new student's class link failed in part.", { mobile, failures });
    } else if (report.whatsappSent.length || report.emailSent.length) {
      logger.info("Sent a new student's class link.", { mobile });
    }
  } catch (error) {
    logger.error("Sending a new student's class link failed.", {
      mobile,
      message: error instanceof Error ? error.message : "unknown error",
    });
  }
};

const STATUS_RANK: Record<string, number> = { accepted: 0, sent: 1, delivered: 2, read: 3 };

// Delivery receipts from the WhatsApp webhook.
export const recordWhatsAppStatus = async (update: {
  id: string;
  status: string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
}) => {
  let model: typeof OnlineRegistration | typeof ClassLinkTest = OnlineRegistration;
  let student = await OnlineRegistration.findOne({ linkWhatsAppMessageId: update.id }, { linkWhatsAppStatus: 1 }).lean<{
    _id: unknown;
    linkWhatsAppStatus?: string;
  } | null>();

  if (!student) {
    model = ClassLinkTest;
    student = await ClassLinkTest.findOne({ linkWhatsAppMessageId: update.id }, { linkWhatsAppStatus: 1 }).lean<{
      _id: unknown;
      linkWhatsAppStatus?: string;
    } | null>();
  }

  if (!student) {
    return;
  }

  if (update.status === "failed") {
    const error = update.errors?.[0];
    const detail = [error?.code, error?.error_data?.details || error?.message || error?.title].filter(Boolean).join(": ");
    await (model as typeof OnlineRegistration).updateOne(
      { _id: student._id },
      { $set: { linkWhatsAppStatus: "failed", linkWhatsAppError: `Not delivered: ${detail || "unknown reason"}` } },
    );
    return;
  }

  const current = STATUS_RANK[student.linkWhatsAppStatus ?? ""] ?? -1;
  const next = STATUS_RANK[update.status];

  if (next !== undefined && next > current && student.linkWhatsAppStatus !== "failed") {
    await (model as typeof OnlineRegistration).updateOne({ _id: student._id }, { $set: { linkWhatsAppStatus: update.status } });
  }
};

// A test send to any number, through the same Zoom + WhatsApp path as a
// student's, without a registration (see models/ClassLinkTest.ts). Sending
// to the same number again reuses its Zoom link and short link.
export const sendTestClassLink = async (input: { phone: string; name: string }) => {
  let digits = digitsOf(input.phone);

  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  if (digits.length < 11) {
    throw new Error(`${input.phone}: give a full mobile number (10 digits for India, or with the country code).`);
  }

  const phone = `+${digits}`;
  let test = await ClassLinkTest.findOne({ phone });

  if (!test) {
    test = await ClassLinkTest.create({ phone, name: input.name });
  } else if (test.name !== input.name) {
    test.name = input.name;
  }

  if (!test.zoomJoinUrl) {
    const zoomEmail = `linktest${digits}@meerasakhrani.in`;
    const [result] = await registerBatch([{ email: zoomEmail, ...splitName(input.name) }]);

    if (!result?.join_url) {
      throw new Error(`${phone}: Zoom returned no link.`);
    }

    test.zoomJoinUrl = result.join_url;
    test.zoomRegistrantId = result.registrant_id;
    test.zoomEmail = zoomEmail;
  }

  if (!test.joinToken) {
    test.joinToken = newToken();
  }

  await test.save();

  try {
    const messageId = await sendClassLinkTemplate({
      phone,
      name: input.name,
      token: test.joinToken,
      extraParams: CLASS_LINK_TEMPLATE_VALUES,
    });
    test.linkWhatsAppSentAt = new Date();
    test.linkWhatsAppMessageId = messageId;
    test.linkWhatsAppStatus = "accepted";
    test.linkWhatsAppError = undefined;
    await test.save();
    return { phone, link: joinLinkFor(test.joinToken), ok: true as const };
  } catch (error) {
    test.linkWhatsAppError = error instanceof Error ? error.message : "unknown error";
    await test.save();
    return { phone, link: joinLinkFor(test.joinToken), ok: false as const, error: test.linkWhatsAppError };
  }
};
