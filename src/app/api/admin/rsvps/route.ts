import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { sql } from "@/lib/db";
import type { RsvpRow } from "@/lib/rsvp";

export const runtime = "nodejs";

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

export async function DELETE() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  await sql(`delete from rsvps`);
  await sql(`delete from rate_limits`);
  return NextResponse.json({ ok: true });
}
