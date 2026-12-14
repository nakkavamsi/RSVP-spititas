import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { BIND_COOKIE, verifyFormChallenge } from "@/lib/form-challenge";
import {
  isSelectionAvailable,
  loadInventoryUsage,
} from "@/lib/inventory";
import {
  HOUSEHOLD_ALREADY_REGISTERED_ERROR,
  normalizeRsvpInput,
} from "@/lib/rsvp";
import { isPublicSiteOpen } from "@/lib/site-settings";
import { assertRsvpBurstAllowed } from "@/lib/submission-guards";

export const runtime = "nodejs";

/** Cap JSON body size without relying on per-network rate limits. */
const MAX_BODY_BYTES = 32_768;

type ExistingRsvp = {
  id: number | string;
  resident_name: string;
  address_unit: string;
  email: string | null;
  phone: string | null;
};

function digitsOnly(value: string | null | undefined): string {
  return String(value ?? "").replace(/\D/g, "");
}

function sameContact(
  row: ExistingRsvp,
  email: string,
  phone: string,
): boolean {
  const rowEmail = String(row.email ?? "")
    .trim()
    .toLowerCase();
  const rowPhone = digitsOnly(row.phone);
  return (
    rowEmail !== "" &&
    rowPhone.length === 10 &&
    rowEmail === email.trim().toLowerCase() &&
    rowPhone === phone
  );
}

function sameNameAndAddress(
  row: ExistingRsvp,
  residentName: string,
  addressUnit: string,
): boolean {
  return (
    row.resident_name.trim().toLowerCase() === residentName.trim().toLowerCase() &&
    row.address_unit.trim().toLowerCase() === addressUnit.trim().toLowerCase()
  );
}

/** Exact household retry: name + address + email + phone all match. */
function isExactRegisteredRetry(
  row: ExistingRsvp,
  residentName: string,
  addressUnit: string,
  email: string,
  phone: string,
): boolean {
  return (
    sameNameAndAddress(row, residentName, addressUnit) &&
    sameContact(row, email, phone)
  );
}

/** Reject repeat full name or repeat address separately (case-insensitive). */
async function findByNameOrAddress(
  residentName: string,
  addressUnit: string,
): Promise<ExistingRsvp | null> {
  const byName = await sql<ExistingRsvp>(
    `select id, resident_name, address_unit, email, phone from rsvps
     where lower(resident_name) = lower($1)
     limit 1`,
    [residentName],
  );
  if (byName[0]) return byName[0];

  const byAddress = await sql<ExistingRsvp>(
    `select id, resident_name, address_unit, email, phone from rsvps
     where lower(address_unit) = lower($1)
     limit 1`,
    [addressUnit],
  );
  return byAddress[0] ?? null;
}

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

  const jar = await cookies();
  const challengeCheck = await verifyFormChallenge(
    (body as { formTicket?: unknown }).formTicket ??
      (body as { formChallenge?: unknown }).formChallenge,
    jar.get(BIND_COOKIE)?.value,
  );
  if (!challengeCheck.ok) {
    return NextResponse.json({ error: challengeCheck.error }, { status: 400 });
  }

  const parsed = normalizeRsvpInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const burst = await assertRsvpBurstAllowed();
  if (!burst.ok) {
    return NextResponse.json({ error: burst.error }, { status: 429 });
  }

  const data = parsed.data;
  try {
    const existing = await findByNameOrAddress(
      data.residentName,
      data.addressUnit,
    );
    if (existing) {
      // Soft retry only when name, address, email, and phone all match.
      // Never overwrite another household's RSVP.
      if (
        isExactRegisteredRetry(
          existing,
          data.residentName,
          data.addressUnit,
          data.email,
          data.phone,
        )
      ) {
        return NextResponse.json({
          ok: true,
          alreadyRegistered: true,
        });
      }
      return NextResponse.json(
        { error: HOUSEHOLD_ALREADY_REGISTERED_ERROR },
        { status: 400 },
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

    await sql<{ id: number | string }>(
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
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      /rsvps_address_unit_lower_uidx|rsvps_resident_name_lower_uidx|unique|duplicate/i.test(
        message,
      )
    ) {
      try {
        const existing = await findByNameOrAddress(
          data.residentName,
          data.addressUnit,
        );
        if (
          existing &&
          isExactRegisteredRetry(
            existing,
            data.residentName,
            data.addressUnit,
            data.email,
            data.phone,
          )
        ) {
          return NextResponse.json({
            ok: true,
            alreadyRegistered: true,
          });
        }
      } catch {
        // fall through
      }
      return NextResponse.json(
        { error: HOUSEHOLD_ALREADY_REGISTERED_ERROR },
        { status: 400 },
      );
    }
    console.error("rsvp insert failed", error);
    return NextResponse.json(
      { error: "Could not save your RSVP. Please try again." },
      { status: 500 },
    );
  }
}
