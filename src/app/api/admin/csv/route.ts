import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { sql } from "@/lib/db";
import { toCsv, type RsvpRow } from "@/lib/rsvp";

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
     order by created_at asc`,
  );
  const csv = toCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="spiritas-winter-holiday-rsvps.csv"',
      "Cache-Control": "no-store",
    },
  });
}
