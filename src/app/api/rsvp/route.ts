import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { verifyFormChallenge } from "@/lib/form-challenge";
import {
  isSelectionAvailable,
  loadInventoryUsage,
} from "@/lib/inventory";
import {
  ADDRESS_ALREADY_RESERVED_ERROR,
  NAME_ALREADY_RESERVED_ERROR,
  normalizeRsvpInput,
} from "@/lib/rsvp";
import { isPublicSiteOpen } from "@/lib/site-settings";

export const runtime = "nodejs";

/** Cap JSON body size without relying on per-network rate limits. */
const MAX_BODY_BYTES = 32_768;

export async function POST(request: Request) {
  if (!(await isPublicSiteOpen())) {
    return NextResponse.json(
      {
        error:
          "RSVPs are currently closed. Please check back later or contact the organizers.",
      },
      { status: 403 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const challengeCheck = verifyFormChallenge(
    (body as { formChallenge?: unknown }).formChallenge,
    (body as { formIssuedAt?: unknown }).formIssuedAt,
  );
  if (!challengeCheck.ok) {
    return NextResponse.json({ error: challengeCheck.error }, { status: 400 });
  }

  const parsed = normalizeRsvpInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const data = parsed.data;
  try {
    const existingName = await sql<{ id: number | string }>(
      `select id from rsvps
       where lower(resident_name) = lower($1)
       limit 1`,
      [data.residentName],
    );
    if (existingName.length > 0) {
      return NextResponse.json(
        { error: NAME_ALREADY_RESERVED_ERROR },
        { status: 409 },
      );
    }

    const existingAddress = await sql<{ id: number | string }>(
      `select id from rsvps
       where lower(address_unit) = lower($1)
       limit 1`,
      [data.addressUnit],
    );
    if (existingAddress.length > 0) {
      return NextResponse.json(
        { error: ADDRESS_ALREADY_RESERVED_ERROR },
        { status: 409 },
      );
    }

    const usage = await loadInventoryUsage();
    const stock = isSelectionAvailable(usage, {
      foodMode: data.foodMode,
      foodPack: data.foodPack,
      mealIndian: data.mealIndian,
      mealQuesadilla: data.mealQuesadilla,
      mealHotDog: data.mealHotDog,
      treatCount: data.treatCount,
      beverageCount: data.beverageCount,
    });
    if (!stock.ok) {
      return NextResponse.json({ error: stock.error }, { status: 409 });
    }

    const rows = await sql<{ id: number | string }>(
      `insert into rsvps (
        resident_name, address_unit, email, phone, adults, children,
        staying_for_movie, food_mode, food_pack, meal_indian, meal_quesadilla,
        meal_hot_dog, treat_count, beverage_count, notes
      ) values (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
      )
      returning id`,
      [
        data.residentName,
        data.addressUnit,
        data.email || null,
        data.phone || null,
        data.adults,
        data.children,
        data.stayingForMovie,
        data.foodMode,
        data.foodPack,
        data.mealIndian,
        data.mealQuesadilla,
        data.mealHotDog,
        data.treatCount,
        data.beverageCount,
        data.notes || null,
      ],
    );
    return NextResponse.json({ ok: true, id: rows[0]?.id ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/rsvps_address_unit_lower_uidx/i.test(message)) {
      return NextResponse.json(
        { error: ADDRESS_ALREADY_RESERVED_ERROR },
        { status: 409 },
      );
    }
    if (
      /rsvps_resident_name_lower_uidx/i.test(message) ||
      /unique|duplicate/i.test(message)
    ) {
      return NextResponse.json(
        { error: NAME_ALREADY_RESERVED_ERROR },
        { status: 409 },
      );
    }
    console.error("rsvp insert failed", error);
    return NextResponse.json(
      { error: "Could not save your RSVP. Please try again." },
      { status: 500 },
    );
  }
}
