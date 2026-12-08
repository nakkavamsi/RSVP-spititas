import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { sql } from "@/lib/db";
import type { RsvpRow } from "@/lib/rsvp";

export const runtime = "nodejs";

async function clearAllRsvps() {
  await sql(`delete from rsvps`);
  await sql(`delete from rate_limits`);
}

function parseDeleteIds(raw: unknown): number[] | "invalid" {
  if (!Array.isArray(raw)) return "invalid";

  const ids: number[] = [];
  const seen = new Set<number>();
  for (const value of raw) {
    const id = typeof value === "number" ? value : Number(value);
    if (!Number.isInteger(id) || id < 1 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rows = await sql<RsvpRow>(
    `select id, resident_name, address_unit, email, phone, adults, children,
            staying_for_movie, food_mode, food_pack, meal_indian,
            meal_quesadilla, meal_hot_dog, treat_count, beverage_count,
            notes, created_at
     from rsvps
     order by created_at desc`,
  );
  return NextResponse.json({ rows });
}

export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const text = await request.text();

  // Empty body keeps the existing Clear all button behavior.
  if (text.trim() === "") {
    await clearAllRsvps();
    return NextResponse.json({ ok: true });
  }

  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body as { clearAll?: unknown; ids?: unknown };

  if (record.clearAll === true) {
    await clearAllRsvps();
    return NextResponse.json({ ok: true });
  }

  if (!Object.prototype.hasOwnProperty.call(record, "ids")) {
    return NextResponse.json(
      { error: "Provide ids to delete, or clearAll to remove every RSVP." },
      { status: 400 },
    );
  }

  const ids = parseDeleteIds(record.ids);
  if (ids === "invalid") {
    return NextResponse.json(
      { error: "ids must be an array of RSVP ids." },
      { status: 400 },
    );
  }

  if (ids.length === 0) {
    return NextResponse.json(
      { error: "Select at least one RSVP to delete." },
      { status: 400 },
    );
  }

  if (ids.length > 500) {
    return NextResponse.json(
      { error: "Too many RSVPs selected at once." },
      { status: 400 },
    );
  }

  const placeholders = ids.map((_, index) => `$${index + 1}`).join(", ");
  const deleted = await sql<{ id: number | string }>(
    `delete from rsvps where id in (${placeholders}) returning id`,
    ids,
  );

  return NextResponse.json({ ok: true, deleted: deleted.length });
}
