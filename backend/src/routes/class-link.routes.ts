import express, { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";

import { ONLINE_CLASS_DETAILS } from "../config/courses.js";
import { env } from "../config/env.js";
import { connectToDatabase } from "../db/connect.js";
import { logger } from "../lib/logger.js";
import { isValidWebhookSignature, statusUpdatesFrom } from "../lib/whatsapp.js";
import { OnlineRegistration } from "../models/OnlineRegistration.js";
import { ClassLinkTest } from "../models/ClassLinkTest.js";
import { recordWhatsAppStatus } from "../services/class-link.service.js";

// GET /api/join/:token — a student's personal link: counts the visit and
// redirects to their own Zoom join link.
export const joinRouter = Router();

// Generous: many students on one mobile network can share an IP address.
const joinLimiter = rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false });

const notFoundPage = () => {
  const support = ONLINE_CLASS_DETAILS.supportWhatsApp;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link not valid</title></head>
<body style="margin:0;font-family:Arial,Helvetica,sans-serif;background:#f4efe9;color:#3a3235;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box">
<div style="max-width:420px;background:#fff;border-radius:14px;padding:32px;text-align:center;box-shadow:0 4px 18px rgba(60,40,50,.06)">
<p style="margin:0 0 8px;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#a8768a">Meera Sakhrani Beauty</p>
<h1 style="margin:0 0 12px;font:400 22px Georgia,serif">This link isn't valid</h1>
<p style="margin:0 0 20px;line-height:1.6">Please use the link we sent you on WhatsApp or email. Still stuck? Message us and we'll help you join.</p>
<a href="https://wa.me/${support}" style="display:inline-block;padding:12px 28px;background:#a8768a;color:#fff;text-decoration:none;border-radius:999px;font-weight:600">WhatsApp us</a>
</div></body></html>`;
};

joinRouter.get("/:token", joinLimiter, async (request: Request, response: Response) => {
  const token = String(request.params.token || "");
  response.set("Cache-Control", "no-store");
  response.set("Referrer-Policy", "no-referrer");

  if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) {
    response.status(404).type("html").send(notFoundPage());
    return;
  }

  try {
    await connectToDatabase();
    const visit = { $inc: { linkOpenCount: 1 }, $min: { linkOpenedAt: new Date() } };
    const student =
      (await OnlineRegistration.findOneAndUpdate(
        { joinToken: token, zoomJoinUrl: { $exists: true, $ne: "" }, paymentStatus: { $ne: "REFUNDED" } },
        visit,
        { projection: { zoomJoinUrl: 1 } },
      ).lean<{ zoomJoinUrl?: string } | null>()) ??
      // A test send (scripts/send-class-links.ts --test-to).
      (await ClassLinkTest.findOneAndUpdate(
        { joinToken: token, zoomJoinUrl: { $exists: true, $ne: "" } },
        visit,
        { projection: { zoomJoinUrl: 1 } },
      ).lean<{ zoomJoinUrl?: string } | null>());

    if (!student?.zoomJoinUrl) {
      response.status(404).type("html").send(notFoundPage());
      return;
    }

    response.redirect(302, student.zoomJoinUrl);
  } catch (error) {
    logger.error("Opening a class link failed.", { message: error instanceof Error ? error.message : "unknown error" });
    response.status(500).type("html").send(notFoundPage());
  }
});

// /api/whatsapp/webhook — Meta's delivery receipts for the class link
// messages (set up under WhatsApp > Configuration in the Meta app).
export const whatsappWebhookRouter = Router();

whatsappWebhookRouter.get("/webhook", (request: Request, response: Response) => {
  const mode = request.query["hub.mode"];
  const verifyToken = request.query["hub.verify_token"];

  if (mode === "subscribe" && env.whatsappWebhookVerifyToken && verifyToken === env.whatsappWebhookVerifyToken) {
    response.status(200).type("text").send(String(request.query["hub.challenge"] ?? ""));
    return;
  }

  response.sendStatus(403);
});

whatsappWebhookRouter.post(
  "/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  async (request: Request, response: Response) => {
    const raw = Buffer.isBuffer(request.body) ? request.body : Buffer.from("");

    if (!isValidWebhookSignature(raw, request.get("x-hub-signature-256"))) {
      response.sendStatus(401);
      return;
    }

    // Answer at once; Meta retries anything slow.
    response.sendStatus(200);

    try {
      const updates = statusUpdatesFrom(JSON.parse(raw.toString("utf8") || "{}"));

      if (updates.length > 0) {
        await connectToDatabase();

        for (const update of updates) {
          await recordWhatsAppStatus(update);
        }
      }
    } catch (error) {
      logger.error("Handling a WhatsApp webhook failed.", {
        message: error instanceof Error ? error.message : "unknown error",
      });
    }
  },
);
