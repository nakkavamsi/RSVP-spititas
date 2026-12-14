import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { BIND_COOKIE, verifyFormChallenge } from "@/lib/form-challenge";
import {
  isSelectionAvailable,
  loadInventoryUsage,
} from "@/lib/inventory";
import { normalizeRsvpInput } from "@/lib/rsvp";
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

/** Match only when both resident name and address agree. */
async function findByNameAndAddress(
  residentName: string,
  addressUnit: string,
): Promise<ExistingRsvp | null> {
  const rows = await sql<ExistingRsvp>(
    `select id, resident_name, address_unit, email, phone from rsvps
     where lower(resident_name) = lower($1)
       and lower(address_unit) = lower($2)
     limit 1`,
    [residentName, addressUnit],
  );
  return rows[0] ?? null;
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
    const existing = await findByNameAndAddress(
      data.residentName,
      data.addressUnit,
    );
    if (existing && sameContact(existing, data.email, data.phone)) {
      // Same household retrying after a lost confirmation page.
      return NextResponse.json({
        ok: true,
        alreadyRegistered: true,
      });
    }

    const usage = await loadInventoryUsage(existing?.id);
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

    if (existing) {
      // Same name + address with updated details → replace in place so a
      // neighbor is never permanently locked out by an earlier squat.
      await sql(
        `update rsvps set
           email = $2,
           phone = $3,
           adults = $4,
           children = $5,
           staying_for_movie = $6,
           food_mode = $7,
           food_pack = $8,
           meal_indian = $9,
           meal_quesadilla = $10,
           meal_hot_dog = $11,
           treat_count = $12,
           beverage_count = $13,
           notes = $14
         where id = $1`,
        [
          existing.id,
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
      return NextResponse.json({ ok: true, updated: true });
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
    if (/rsvps_resident_name_address_lower_uidx|unique|duplicate/i.test(message)) {
      try {
        const raced = await findByNameAndAddress(
          data.residentName,
          data.addressUnit,
        );
        if (raced && sameContact(raced, data.email, data.phone)) {
          return NextResponse.json({
            ok: true,
            alreadyRegistered: true,
          });
        }
        if (raced) {
          const usage = await loadInventoryUsage(raced.id);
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
          await sql(
            `update rsvps set
               email = $2,
               phone = $3,
               adults = $4,
               children = $5,
               staying_for_movie = $6,
               food_mode = $7,
               food_pack = $8,
               meal_indian = $9,
               meal_quesadilla = $10,
               meal_hot_dog = $11,
               treat_count = $12,
               beverage_count = $13,
               notes = $14
             where id = $1`,
            [
              raced.id,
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
          return NextResponse.json({ ok: true, updated: true });
        }
      } catch {
        // fall through
      }
      return NextResponse.json(
        {
          error:
            "Could not complete this RSVP. Please refresh and try again, or contact the organizers.",
        },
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
