import { createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";

const MIN_FILL_MS = 2_500;
const MAX_AGE_MS = 30 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function pruneOldTickets(): Promise<void> {
  await sql(
    `delete from form_tickets
     where issued_at < now() - interval '2 hours'
        or (used_at is not null and used_at < now() - interval '1 hour')`,
  );
}

/**
 * Issue a single-use form ticket stored (hashed) in Postgres.
 * No admin password or shared HMAC key is exposed to visitors.
 */
export async function issueFormChallenge(): Promise<{
  formTicket: string;
  formIssuedAt: number;
}> {
  try {
    await pruneOldTickets();
  } catch {
    // Table may not exist yet during a race with migrate; issue still attempts insert.
  }

  const formTicket = randomBytes(32).toString("hex");
  const tokenHash = hashToken(formTicket);
  const rows = await sql<{ issued_at: string | Date }>(
    `insert into form_tickets (token_hash, issued_at)
     values ($1, now())
     returning issued_at`,
    [tokenHash],
  );
  const issued = rows[0]?.issued_at;
  const formIssuedAt =
    issued instanceof Date ? issued.getTime() : Date.parse(String(issued));

  return {
    formTicket,
    formIssuedAt: Number.isFinite(formIssuedAt) ? formIssuedAt : Date.now(),
  };
}

/**
 * Consume a single-use ticket: min fill time, short TTL, one successful use.
 * No IP / network rate limiting.
 */
export async function verifyFormChallenge(
  ticketRaw: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const formTicket = String(ticketRaw ?? "").trim();
  if (!/^[a-f0-9]{64}$/i.test(formTicket)) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const tokenHash = hashToken(formTicket);
  try {
    const rows = await sql<{ id: string }>(
      `update form_tickets
       set used_at = now()
       where token_hash = $1
         and used_at is null
         and issued_at <= now() - ($2::double precision * interval '1 millisecond')
         and issued_at >= now() - ($3::double precision * interval '1 millisecond')
       returning token_hash as id`,
      [tokenHash, MIN_FILL_MS, MAX_AGE_MS],
    );

    if (rows.length > 0) {
      return { ok: true };
    }

    const existing = await sql<{ used_at: string | Date | null; issued_at: string | Date }>(
      `select used_at, issued_at from form_tickets where token_hash = $1 limit 1`,
      [tokenHash],
    );
    const row = existing[0];
    if (!row) {
      return {
        ok: false,
        error: "Please refresh the page and try submitting again.",
      };
    }
    if (row.used_at) {
      return {
        ok: false,
        error: "This form was already used. Please refresh the page and try again.",
      };
    }
    const issuedAt =
      row.issued_at instanceof Date
        ? row.issued_at.getTime()
        : Date.parse(String(row.issued_at));
    const age = Date.now() - issuedAt;
    if (age < MIN_FILL_MS) {
      return {
        ok: false,
        error: "Please take a moment to finish the form, then try again.",
      };
    }
    return {
      ok: false,
      error: "This form expired. Please refresh the page and try again.",
    };
  } catch {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }
}
