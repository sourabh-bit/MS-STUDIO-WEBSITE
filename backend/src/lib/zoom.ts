import { env } from "../config/env.js";

// Zoom REST API through a Server-to-Server OAuth app (Zoom Marketplace).
// Scopes it needs: meeting:read:meeting:admin and
// meeting:write:batch_registrants:admin (or the classic meeting:read:admin
// and meeting:write:admin).

const API = "https://api.zoom.us/v2";

let cachedToken: { value: string; expiresAt: number } | null = null;

export const isZoomConfigured = () =>
  Boolean(env.zoomAccountId && env.zoomClientId && env.zoomClientSecret && env.zoomMeetingId);

const getAccessToken = async () => {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const basic = Buffer.from(`${env.zoomClientId}:${env.zoomClientSecret}`).toString("base64");
  const response = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(env.zoomAccountId)}`,
    { method: "POST", headers: { Authorization: `Basic ${basic}` } },
  );
  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    reason?: string;
    error?: string;
  };

  if (!response.ok || !body.access_token) {
    throw new Error(`Zoom sign-in failed (${response.status}): ${body.reason || body.error || "no token"}`);
  }

  cachedToken = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
};

const zoomRequest = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const token = await getAccessToken();
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await response.text();
  const body = text ? (JSON.parse(text) as T & { message?: string; code?: number }) : ({} as T & { message?: string });

  if (!response.ok) {
    throw new Error(`Zoom ${init.method ?? "GET"} ${path} failed (${response.status}): ${body.message || text}`);
  }

  return body;
};

export type ZoomMeeting = {
  id: number;
  topic: string;
  type: number;
  start_time?: string;
  timezone?: string;
  duration?: number;
  settings?: {
    approval_type?: number; // 0 automatic, 1 manual, 2 no registration required
    registration_type?: number;
    waiting_room?: boolean;
    join_before_host?: boolean;
    meeting_authentication?: boolean;
    registrants_confirmation_email?: boolean;
    registrants_email_notification?: boolean;
  };
};

export const getMeeting = (meetingId = env.zoomMeetingId) => zoomRequest<ZoomMeeting>(`/meetings/${meetingId}`);

export type ZoomRegistrantInput = { email: string; firstName: string; lastName: string };
export type ZoomRegistrant = { email: string; join_url: string; registrant_id: string };

// Registers up to 30 people at once, approved straight away even though the
// meeting is set to manual approval, so only people added here get in:
// anyone registering themselves from the meeting's page waits for an
// approval that never comes. Zoom's own emails are off; the students get
// their link from us. Someone already registered gets their existing link.
export const registerBatch = async (registrants: ZoomRegistrantInput[], meetingId = env.zoomMeetingId) => {
  if (registrants.length === 0) {
    return [];
  }

  if (registrants.length > 30) {
    throw new Error("Zoom takes at most 30 registrants per batch.");
  }

  const body = await zoomRequest<{ registrants?: ZoomRegistrant[] }>(`/meetings/${meetingId}/batch_registrants`, {
    method: "POST",
    body: JSON.stringify({
      auto_approve: true,
      registrants_confirmation_email: false,
      registrants: registrants.map((r) => ({
        email: r.email,
        first_name: r.firstName.slice(0, 64),
        last_name: r.lastName ? r.lastName.slice(0, 64) : undefined,
      })),
    }),
  });

  return body.registrants ?? [];
};
