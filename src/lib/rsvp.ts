import {
  normalizeFoodSelection,
  summarizeFood,
  type FoodPack,
  type FoodSelection,
} from "@/lib/food";

export type RsvpRow = {
  id: number | string;
  resident_name: string;
  address_unit: string;
  email: string | null;
  phone: string | null;
  adults: number;
  children: number;
  staying_for_movie: boolean;
  food_mode: string;
  food_pack: string | null;
  meal_indian: number;
  meal_quesadilla: number;
  meal_hot_dog: number;
  treat_count: number;
  beverage_count: number;
  notes: string | null;
  created_at: string | Date;
};

export type RsvpInput = {
  residentName: string;
  addressUnit: string;
  email: string;
  phone: string;
  adults: number;
  children: number;
  stayingForMovie: boolean;
  notes: string;
  website?: string;
} & FoodSelection;

/** Example shown in the form placeholder. */
export const ADDRESS_EXAMPLE = "123 Oak St, Little Elm, TX";

export const ADDRESS_FORMAT_HINT =
  "Address now expects house number, street, city, state (example: 123 Oak St, Little Elm, TX)";

export const ADDRESS_FORMAT_ERROR =
  "Please enter your address as house number, street, city, state (example: 123 Oak St, Little Elm, TX).";

/**
 * Normalize house # → street → city → state for storage and duplicate checks:
 * trim, collapse whitespace, tidy comma spacing, drop a trailing period.
 */
export function normalizeResidentAddress(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\.$/, "");
}

/**
 * Practical single-line address: house # → street → city → state
 * (optional ZIP). Example: "123 Oak St, Dallas, TX" or "... TX 75068".
 */
export function isValidResidentAddress(value: string): boolean {
  const address = normalizeResidentAddress(value);
  if (address.length < 12 || address.length > 200) return false;
  return /^\d+[A-Za-z]?\s+[^,]+,\s*[^,]+,\s*[A-Za-z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/.test(
    address,
  );
}

/** Generic duplicate message — does not reveal whether name or address matched. */
export const HOUSEHOLD_ALREADY_REGISTERED_ERROR =
  "This household is already registered. If that was you, try again with the same email and phone to see your confirmation, or contact the organizers.";

/** @deprecated Prefer HOUSEHOLD_ALREADY_REGISTERED_ERROR (no name/address oracle). */
export const ADDRESS_ALREADY_RESERVED_ERROR = HOUSEHOLD_ALREADY_REGISTERED_ERROR;

/** @deprecated Prefer HOUSEHOLD_ALREADY_REGISTERED_ERROR (no name/address oracle). */
export const NAME_ALREADY_RESERVED_ERROR = HOUSEHOLD_ALREADY_REGISTERED_ERROR;

export function normalizeRsvpInput(raw: unknown):
  | { ok: true; data: RsvpInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request." };
  }
  const body = raw as Record<string, unknown>;

  const nameParts = String(body.residentName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const residentName = nameParts.join(" ");
  const addressUnit = normalizeResidentAddress(
    String(body.addressUnit ?? ""),
  );
  const email = String(body.email ?? "").trim();
  const phoneDigits = String(body.phone ?? "").replace(/\D/g, "");
  const notes = String(body.notes ?? "").trim();
  const website = String(body.website ?? "").trim();
  const adultsRaw = String(body.adults ?? "").trim();
  const childrenRaw = String(body.children ?? "").trim();
  const adults = /^\d+$/.test(adultsRaw) ? Number(adultsRaw) : NaN;
  const children = /^\d+$/.test(childrenRaw) ? Number(childrenRaw) : NaN;
  const stayingForMovie =
    body.stayingForMovie === true ||
    body.stayingForMovie === "yes" ||
    body.stayingForMovie === "true";

  if (website !== "") {
    return { ok: false, error: "Unable to submit right now." };
  }
  if (residentName.length < 3 || residentName.length > 120) {
    return {
      ok: false,
      error: "Please enter your resident full name (first and last name).",
    };
  }
  if (
    nameParts.length < 2 ||
    nameParts.some((part) => !/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(part))
  ) {
    return {
      ok: false,
      error: "Please enter both first and last name.",
    };
  }
  if (!isValidResidentAddress(addressUnit)) {
    return {
      ok: false,
      error: ADDRESS_FORMAT_ERROR,
    };
  }
  if (!email) {
    return { ok: false, error: "Please provide an email address." };
  }
  // Require local@domain.tld (e.g. name@xxxx.com).
  if (
    !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(
      email,
    )
  ) {
    return {
      ok: false,
      error: "Please enter a valid email address (example: name@xxxx.com).",
    };
  }
  if (!/^\d{10}$/.test(phoneDigits)) {
    return {
      ok: false,
      error: "Please enter a 10-digit phone number.",
    };
  }
  const phone = phoneDigits;
  if (!Number.isInteger(adults) || adults < 0 || adults > 50) {
    return {
      ok: false,
      error: "Adults must be a whole number from 0 to 50 (no decimals).",
    };
  }
  if (!Number.isInteger(children) || children < 0 || children > 50) {
    return {
      ok: false,
      error: "Children must be a whole number from 0 to 50 (no decimals).",
    };
  }
  if (adults + children < 1) {
    return { ok: false, error: "Please include at least one guest." };
  }
  if (notes.length > 1000) {
    return { ok: false, error: "Notes must be under 1000 characters." };
  }

  const food = normalizeFoodSelection(body);
  if (!food.ok) {
    return food;
  }

  return {
    ok: true,
    data: {
      residentName,
      addressUnit,
      email,
      phone,
      adults,
      children,
      stayingForMovie,
      notes,
      ...food.data,
    },
  };
}

export function toCsv(rows: RsvpRow[]): string {
  const headers = [
    "id",
    "resident_name",
    "address_unit",
    "email",
    "phone",
    "adults",
    "children",
    "staying_for_movie",
    "food_mode",
    "food_pack",
    "food_summary",
    "meal_indian",
    "meal_quesadilla",
    "meal_hot_dog",
    "treat_count",
    "beverage_count",
    "notes",
    "created_at",
  ];
  const escape = (value: unknown) => {
    let text =
      value === null || value === undefined
        ? ""
        : value instanceof Date
          ? value.toISOString()
          : String(value);
    // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR).
    if (/^[\t\r =+\-@]/.test(text)) {
      text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.resident_name,
        row.address_unit,
        row.email ?? "",
        row.phone ?? "",
        row.adults,
        row.children,
        row.staying_for_movie ? "yes" : "no",
        row.food_mode,
        row.food_pack ?? "",
        summarizeFood(row),
        row.meal_indian,
        row.meal_quesadilla,
        row.meal_hot_dog,
        row.treat_count,
        row.beverage_count,
        row.notes ?? "",
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at,
      ]
        .map(escape)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

export type { FoodPack };
