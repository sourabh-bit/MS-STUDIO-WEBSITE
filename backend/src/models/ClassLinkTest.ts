import { Schema } from "mongoose";

import { classModel } from "../db/class-databases.js";

// Test sends of the class link (scripts/send-class-links.ts --test-to):
// kept apart from the students' registrations, so they never reach the
// Google Sheet or the student counts, but follow exactly the same path
// (Zoom registrant, WhatsApp template, /api/join/<token> redirect).
const classLinkTestSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    zoomRegistrantId: { type: String },
    zoomJoinUrl: { type: String },
    zoomEmail: { type: String },
    joinToken: { type: String },
    linkWhatsAppSentAt: { type: Date },
    linkWhatsAppMessageId: { type: String, index: true, sparse: true },
    linkWhatsAppStatus: { type: String },
    linkWhatsAppError: { type: String },
    linkOpenedAt: { type: Date },
    linkOpenCount: { type: Number },
  },
  { timestamps: true },
);

classLinkTestSchema.index({ joinToken: 1 }, { unique: true, sparse: true });
classLinkTestSchema.index({ phone: 1 }, { unique: true });

export const ClassLinkTest = classModel("online", "ClassLinkTest", classLinkTestSchema, "class_link_tests");
