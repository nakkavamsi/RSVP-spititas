import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { normalizeRsvpInput } from "@/lib/rsvp";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = normalizeRsvpInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const data = parsed.data;
  try {
    const rows = await sql<{ id: number | string }>(
      `insert into rsvps (
        resident_name, address_unit, email, phone, adults, children,
        staying_for_movie, notes
      ) values ($1, $2, $3, $4, $5, $6, $7, $8)
      returning id`,
      [
        data.residentName,
        data.addressUnit,
        data.email || null,
        data.phone || null,
        data.adults,
        data.children,
        data.stayingForMovie,
        data.notes || null,
      ],
    );
    return NextResponse.json({ ok: true, id: rows[0]?.id ?? null });
  } catch (error) {
    console.error("rsvp insert failed", error);
    return NextResponse.json(
      { error: "Could not save your RSVP. Please try again." },
      { status: 500 },
    );
  }
}
