import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { consumeRateLimit } from "@/lib/rate-limit";

const MIN_FILL_MS = 6_000;
const MAX_AGE_MS = 30 * 60 * 1000;
/** Successful submits allowed per browser binder in one hour. */
const MAX_USES_PER_BIND_HOUR = 3;
/** Ticket refreshes per binder per hour (after the binder cookie exists). */
const MAX_TICKETS_PER_BIND_HOUR = 6;
/**
 * Soft ceiling on brand-new binder cookies (global). Kept high so a few
 * noisy sessions cannot pause the whole neighborhood; per-browser submit
 * caps still apply after the cookie exists.
 */
const MAX_NEW_BINDS_PER_WINDOW = 500;
const NEW_BIND_WINDOW_MS = 15 * 60 * 1000;
const BIND_COOKIE = "sr_form_bind";

function ticketSecret(): string {
  const fromEnv =
    process.env.FORM_TICKET_SECRET?.trim() ||
    process.env.RSVP_ADMIN_PASSWORD?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    "";
  return fromEnv === "" ? "local-dev-form-ticket" : fromEnv;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function b64url(buf: Buffer | string): string {
  const base = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "utf8");
  return base
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromB64url(value: string): Buffer {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, "base64");
}

function signPayload(payload: string): string {
  return b64url(
    createHmac("sha256", ticketSecret()).update(payload).digest(),
  );
}

function safeEqualText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function normalizeBindId(bindRaw?: string | null): string | null {
  const value = String(bindRaw ?? "")
    .trim()
    .toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(value)) return null;
  return value;
}

export { BIND_COOKIE };

export type FormChallenge = {
  formTicket: string;
  formIssuedAt: number;
  bindId: string;
};

/**
 * Bootstrap a binder cookie without minting a submit ticket yet.
 * The browser must call again with the cookie before a ticket is issued.
 */
export async function beginFormBind(): Promise<
  { ok: true; bindId: string } | { ok: false; error: string }
> {
  const minted = await consumeRateLimit(
    "form_bind_create",
    MAX_NEW_BINDS_PER_WINDOW,
    NEW_BIND_WINDOW_MS,
  );
  if (!minted.ok) {
    return {
      ok: false,
      error:
        "Too many new form sessions right now. Please wait a few minutes and try again.",
    };
  }
  return { ok: true, bindId: randomBytes(16).toString("hex") };
}

/**
 * Issue a signed single-use form ticket bound to an existing browser cookie.
 */
export async function issueFormChallenge(
  bindRaw?: string | null,
): Promise<
  { ok: true; challenge: FormChallenge } | { ok: false; error: string }
> {
  const bindId = normalizeBindId(bindRaw);
  if (!bindId) {
    return {
      ok: false,
      error: "Please refresh the page and try again.",
    };
  }

  const ticketQuota = await consumeRateLimit(
    `form_ticket:${hashToken(`bind:${bindId}`)}`,
    MAX_TICKETS_PER_BIND_HOUR,
    60 * 60 * 1000,
  );
  if (!ticketQuota.ok) {
    return {
      ok: false,
      error:
        "This browser requested forms too often. Please wait a bit and try again.",
    };
  }

  const formIssuedAt = Date.now();
  const nonce = randomBytes(16).toString("hex");
  const payload = `${formIssuedAt}.${nonce}.${bindId}`;
  const formTicket = `${b64url(payload)}.${signPayload(payload)}`;
  return {
    ok: true,
    challenge: { formTicket, formIssuedAt, bindId },
  };
}

/**
 * Consume a signed ticket: min fill time, short TTL, bind cookie match,
 * one successful use recorded in Postgres (no unused-ticket farming).
 */
export async function verifyFormChallenge(
  ticketRaw: unknown,
  bindCookieRaw?: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const formTicket = String(ticketRaw ?? "").trim();
  const parts = formTicket.split(".");
  if (parts.length !== 2) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  let payload: string;
  try {
    payload = fromB64url(parts[0]!).toString("utf8");
  } catch {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const expectedSig = signPayload(payload);
  if (!safeEqualText(expectedSig, parts[1]!)) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const [issuedRaw, , bindIdRaw] = payload.split(".");
  const formIssuedAt = Number(issuedRaw);
  const bindId = normalizeBindId(bindIdRaw);
  if (!Number.isFinite(formIssuedAt) || !bindId) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const bindCookie = normalizeBindId(bindCookieRaw);
  if (!bindCookie || !safeEqualText(bindCookie, bindId)) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const age = Date.now() - formIssuedAt;
  if (age < MIN_FILL_MS) {
    return {
      ok: false,
      error: "Please take a moment to finish the form, then try again.",
    };
  }
  if (age > MAX_AGE_MS) {
    return {
      ok: false,
      error: "This form expired. Please refresh the page and try again.",
    };
  }

  const tokenHash = hashToken(formTicket);
  const bindHash = hashToken(`bind:${bindId}`);

  try {
    const submitQuota = await consumeRateLimit(
      `form_submit:${bindHash}`,
      MAX_USES_PER_BIND_HOUR * 2,
      60 * 60 * 1000,
    );
    if (!submitQuota.ok) {
      return {
        ok: false,
        error:
          "This browser already sent several responses. Please wait an hour or try again later.",
      };
    }

    const recentUses = await sql<{ count: number | string }>(
      `select count(*)::int as count from form_tickets
       where bind_hash = $1
         and used_at is not null
         and used_at >= now() - interval '1 hour'`,
      [bindHash],
    );
    if (Number(recentUses[0]?.count || 0) >= MAX_USES_PER_BIND_HOUR) {
      return {
        ok: false,
        error:
          "This browser already sent several responses. Please wait an hour or try again later.",
      };
    }

    const inserted = await sql<{ id: string }>(
      `insert into form_tickets (token_hash, issued_at, used_at, bind_hash)
       values ($1, to_timestamp($2::double precision / 1000.0), now(), $3)
       on conflict (token_hash) do nothing
       returning token_hash as id`,
      [tokenHash, formIssuedAt, bindHash],
    );

    if (inserted.length === 0) {
      return {
        ok: false,
        error:
          "This form was already used. Please refresh the page and try again.",
      };
    }

    if (Math.random() < 0.05) {
      await sql(
        `delete from form_tickets
         where used_at is not null and used_at < now() - interval '2 days'`,
      );
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }
}

export function formBindCookieOptions(bindId: string) {
  return {
    name: BIND_COOKIE,
    value: bindId,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  };
}
