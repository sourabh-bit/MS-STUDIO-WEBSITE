import crypto from "node:crypto";

import { env } from "../config/env.js";

// WhatsApp Cloud API (Meta). A business can only start a conversation with
// an approved message template, so the class link goes out as one:
// template env.whatsappTemplateName with {{1}} = the student's name and
// {{2}}..{{4}} = CLASS_LINK_TEMPLATE_VALUES in the body, and a URL button whose dynamic part {{1}} is the student's join
// token (button URL in the template: <CLASS_LINK_BASE_URL>/{{1}}).

export const isWhatsAppConfigured = () =>
  Boolean(env.whatsappPhoneNumberId && env.whatsappAccessToken && env.whatsappTemplateName);

// Template parameters may not contain new lines, tabs or runs of spaces.
const cleanParam = (value: string, max = 60) => value.replace(/\s+/g, " ").trim().slice(0, max) || "there";

export class WhatsAppError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

export const sendClassLinkTemplate = async (input: { phone: string; name: string; token: string; extraParams?: string[] }) => {
  const to = input.phone.replace(/\D/g, "");

  const response = await fetch(
    `https://graph.facebook.com/${env.whatsappGraphVersion}/${env.whatsappPhoneNumberId}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${env.whatsappAccessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: env.whatsappTemplateName,
          language: { code: env.whatsappTemplateLanguage },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: cleanParam(input.name) },
                ...(input.extraParams ?? []).map((text) => ({ type: "text", text: cleanParam(text, 200) })),
              ],
            },
            { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: input.token }] },
          ],
        },
      }),
    },
  );

  const body = (await response.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string; code?: number; error_data?: { details?: string } };
  };

  if (!response.ok || !body.messages?.[0]?.id) {
    const detail = body.error?.error_data?.details || body.error?.message || `HTTP ${response.status}`;
    throw new WhatsAppError(`WhatsApp send failed: ${detail}`, body.error?.code);
  }

  return body.messages[0].id;
};

// Meta signs webhook calls with the app secret (X-Hub-Signature-256).
export const isValidWebhookSignature = (rawBody: Buffer, signature: string | undefined) => {
  if (!env.whatsappAppSecret) {
    return true;
  }

  if (!signature?.startsWith("sha256=")) {
    return false;
  }

  const expected = crypto.createHmac("sha256", env.whatsappAppSecret).update(rawBody).digest("hex");
  const given = signature.slice("sha256=".length);

  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
};

export type WhatsAppStatusUpdate = {
  id: string;
  status: "sent" | "delivered" | "read" | "failed" | string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
};

export const statusUpdatesFrom = (payload: unknown): WhatsAppStatusUpdate[] => {
  const entries = (payload as { entry?: { changes?: { value?: { statuses?: WhatsAppStatusUpdate[] } }[] }[] })?.entry ?? [];
  return entries.flatMap((entry) => (entry.changes ?? []).flatMap((change) => change.value?.statuses ?? []));
};
