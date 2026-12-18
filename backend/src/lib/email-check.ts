import { promises as dns } from "node:dns";

import { logger } from "./logger.js";

// Checks that an email address can actually receive mail, beyond its
// shape: the part after "@" must be a real domain with a mail server
// (an MX record, or failing that an A/AAAA record, which is what mail
// servers fall back to). Catches "priya@gmial.com" and made-up domains
// before the invoice and class link are sent to nowhere.
//
// It cannot prove the mailbox itself exists — no mail provider reveals
// that any more — so "priya123@gmail.com" passes as long as gmail.com does.

// Stricter than the login form's pattern: one "@", no spaces, a dot in the
// domain, letters-only top-level domain of 2+ characters.
const EMAIL_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;

// Common misspellings of the big providers, answered with a suggestion.
const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmaill.com": "gmail.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.co": "outlook.com",
  "icloud.co": "icloud.com",
  "rediffmail.co": "rediffmail.com",
};

// Domains that are certainly real — no DNS lookup needed.
const KNOWN_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.in",
  "yahoo.co.in",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
  "me.com",
  "rediffmail.com",
  "protonmail.com",
  "proton.me",
]);

export type EmailCheckResult = { valid: true; email: string } | { valid: false; message: string };

const DNS_TIMEOUT_MS = 4000;

// Successful answers are remembered for a day; a dead domain for an hour.
const cache = new Map<string, { ok: boolean; expiresAt: number }>();

const withTimeout = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error("DNS lookup timed out."), { code: "ETIMEOUT" })), DNS_TIMEOUT_MS),
    ),
  ]);

// Codes that mean "this domain definitely has no such record". Anything
// else (a timeout, the server's own DNS being down) says nothing about the
// address, and must never turn a student away.
const NO_RECORD_CODES = new Set(["ENOTFOUND", "ENODATA", "ENONAME", "NXDOMAIN"]);

const hasRecord = async (lookup: () => Promise<unknown[]>) => {
  try {
    const records = await withTimeout(lookup());
    return records.length > 0 ? true : false;
  } catch (error) {
    const code = (error as { code?: string })?.code ?? "";
    if (NO_RECORD_CODES.has(code)) {
      return false;
    }
    // Unknown — treat as reachable.
    return null;
  }
};

const domainReceivesMail = async (domain: string) => {
  if (KNOWN_DOMAINS.has(domain)) {
    return true;
  }

  const cached = cache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ok;
  }

  const mx = await hasRecord(() => dns.resolveMx(domain));
  let ok: boolean | null = mx;

  if (mx !== true) {
    const a = await hasRecord(() => dns.resolve4(domain));
    const aaaa = a === true ? true : await hasRecord(() => dns.resolve6(domain));
    // Unreachable only when every lookup positively said "no such record".
    ok = a === true || aaaa === true ? true : mx === false && a === false && aaaa === false ? false : null;
  }

  if (ok === null) {
    logger.warn("Couldn't confirm an email domain — DNS didn't answer. Accepting it.", { domain });
    return true;
  }

  cache.set(domain, { ok, expiresAt: Date.now() + (ok ? 24 : 1) * 60 * 60 * 1000 });
  return ok;
};

export const checkEmailAddress = async (rawEmail: string): Promise<EmailCheckResult> => {
  const email = rawEmail.trim().toLowerCase();

  if (!email) {
    return { valid: false, message: "Enter your email address." };
  }

  if (!EMAIL_PATTERN.test(email) || email.includes("..")) {
    return { valid: false, message: "This doesn't look like a valid email address. Please check it." };
  }

  const [localPart, domain] = email.split("@");
  const suggestion = DOMAIN_TYPOS[domain];

  if (suggestion) {
    return { valid: false, message: `Did you mean ${localPart}@${suggestion}? Please check your email.` };
  }

  if (!(await domainReceivesMail(domain))) {
    return {
      valid: false,
      message: `"${domain}" can't receive emails. Please check your email address for typos.`,
    };
  }

  return { valid: true, email };
};
