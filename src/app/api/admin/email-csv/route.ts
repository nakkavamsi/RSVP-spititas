import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { clientIp } from "@/lib/client-ip";
import { sql } from "@/lib/db";
import { committeeEmail, emailRsvpCsv } from "@/lib/email";
import { consumeRateLimit } from "@/lib/rate-limit";
import { toCsv, type RsvpRow } from "@/lib/rsvp";

export const runtime = "nodejs";

const EMAIL_LIMIT = 5;
const EMAIL_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const ip = clientIp(request);
  const rate = await consumeRateLimit(
    `admin-email-csv:${ip}`,
    EMAIL_LIMIT,
    EMAIL_WINDOW_MS,
  );
  if (!rate.ok) {
    return NextResponse.json(
      {
        error: `Too many email attempts. Try again in ${rate.retryAfterSec} seconds.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  const rows = await sql<RsvpRow>(
    `select id, resident_name, address_unit, email, phone, adults, children,
            staying_for_movie, food_mode, food_pack, meal_indian,
            meal_quesadilla, meal_hot_dog, treat_count, beverage_count,
            notes, created_at
     from rsvps
     order by created_at asc`,
  );
  const csv = toCsv(rows);
  const sent = await emailRsvpCsv(csv, rows.length);
  if (!sent.ok) {
    return NextResponse.json({ error: sent.error }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    to: committeeEmail(),
    rowCount: rows.length,
  });
}
