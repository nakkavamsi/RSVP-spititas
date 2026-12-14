import { TOTAL_PACKAGE_LIMIT } from "@/lib/inventory-limits";
import { sql } from "@/lib/db";

/** Global flood brakes — not IP / network rate limits. */
const RSVP_BURST_LIMIT = 8;
const RSVP_BURST_MINUTES = 15;
const FEEDBACK_BURST_LIMIT = 20;
const FEEDBACK_BURST_MINUTES = 15;
const FEEDBACK_TOTAL_CAP = 5_000;

export async function assertRsvpBurstAllowed(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    const total = await sql<{ count: number | string }>(
      `select count(*)::int as count from rsvps`,
    );
    if (Number(total[0]?.count || 0) >= TOTAL_PACKAGE_LIMIT) {
      return {
        ok: false,
        error:
          "RSVPs are full for this event. Please contact the organizers if you still need help.",
      };
    }

    const rows = await sql<{ count: number | string }>(
      `select count(*)::int as count from rsvps
       where created_at >= now() - ($1::double precision * interval '1 minute')`,
      [RSVP_BURST_MINUTES],
    );
    if (Number(rows[0]?.count || 0) >= RSVP_BURST_LIMIT) {
      return {
        ok: false,
        error:
          "Many RSVPs are coming in right now. Please wait a couple of minutes and try again.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

export async function assertFeedbackAllowed(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    const total = await sql<{ count: number | string }>(
      `select count(*)::int as count from event_feedback`,
    );
    if (Number(total[0]?.count || 0) >= FEEDBACK_TOTAL_CAP) {
      return {
        ok: false,
        error:
          "Feedback is temporarily full. Please try again later or email the organizers.",
      };
    }

    const recent = await sql<{ count: number | string }>(
      `select count(*)::int as count from event_feedback
       where created_at >= now() - ($1::double precision * interval '1 minute')`,
      [FEEDBACK_BURST_MINUTES],
    );
    if (Number(recent[0]?.count || 0) >= FEEDBACK_BURST_LIMIT) {
      return {
        ok: false,
        error:
          "Many feedback responses are coming in right now. Please wait a couple of minutes and try again.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}
