import { TOTAL_PACKAGE_LIMIT } from "@/lib/inventory-limits";
import { sql } from "@/lib/db";

/** Capacity caps only — per-browser session limits live in form-challenge. */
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
    return { ok: true };
  } catch {
    return { ok: true };
  }
}
