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
            staying_for_movie, notes, created_at
     from rsvps
     order by created_at desc`,
  );
  return NextResponse.json({ rows });
}
