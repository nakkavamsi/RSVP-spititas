import { NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { sql } from "@/lib/db";
import {
  isSelectionAvailable,
  loadInventoryUsage,
} from "@/lib/inventory";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  ADDRESS_ALREADY_RESERVED_ERROR,
  NAME_ALREADY_RESERVED_ERROR,
  normalizeRsvpInput,
} from "@/lib/rsvp";
import { isPublicSiteOpen } from "@/lib/site-settings";

export const runtime = "nodejs";

const RSVP_LIMIT = 8;
const RSVP_WINDOW_MS = 60 * 60 * 1000;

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

  const ip = clientIp(request);
  const rate = await consumeRateLimit(
    `rsvp-submit:${ip}`,
    RSVP_LIMIT,
    RSVP_WINDOW_MS,
  );
  if (!rate.ok) {
    return NextResponse.json(
      {
        error: `Too many RSVP submissions from this network. Try again in ${rate.retryAfterSec} seconds.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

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
