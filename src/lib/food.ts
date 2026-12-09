export type FoodMode = "preset" | "manual";
export type FoodPack = "A" | "B" | "C" | "D";

export type FoodCounts = {
  mealIndian: number;
  mealQuesadilla: number;
  mealHotDog: number;
  treatCount: number;
  beverageCount: number;
};

export type FoodSelection = FoodCounts & {
  foodMode: FoodMode;
  foodPack: FoodPack | null;
};

export const FOOD_PACKS: Record<
  FoodPack,
  FoodCounts & { label: string; detail: string; accent: string }
> = {
  A: {
    label: "A · Indian Meal Pack",
    detail: "2 Indian meals + 1 treat + 1 beverage",
    accent: "indian",
    mealIndian: 2,
    mealQuesadilla: 0,
    mealHotDog: 0,
    treatCount: 1,
    beverageCount: 1,
  },
  B: {
    label: "B · Quesadilla Meal Pack",
    detail: "2 quesadillas + 1 treat + 1 beverage",
    accent: "quesadilla",
    mealIndian: 0,
    mealQuesadilla: 2,
    mealHotDog: 0,
    treatCount: 1,
    beverageCount: 1,
  },
  C: {
    label: "C · Mixed Meal Pack",
    detail: "1 Indian + 1 quesadilla + 1 treat + 1 beverage",
    accent: "mixed",
    mealIndian: 1,
    mealQuesadilla: 1,
    mealHotDog: 0,
    treatCount: 1,
    beverageCount: 1,
  },
  D: {
    label: "D · Hot Dog Pack",
    detail: "2 hot dogs + 1 treat + 1 beverage",
    accent: "hotdog",
    mealIndian: 0,
    mealQuesadilla: 0,
    mealHotDog: 2,
    treatCount: 1,
    beverageCount: 1,
  },
};

export function packLabel(pack: FoodPack | null | undefined): string {
  if (!pack) return "";
  return FOOD_PACKS[pack]?.label ?? pack;
}

export function foodItemParts(row: {
  meal_indian?: number | null;
  meal_quesadilla?: number | null;
  meal_hot_dog?: number | null;
  treat_count?: number | null;
  beverage_count?: number | null;
}): string[] {
  return [
    Number(row.meal_indian || 0) ? `${row.meal_indian} Indian` : "",
    Number(row.meal_quesadilla || 0)
      ? `${row.meal_quesadilla} quesadilla`
      : "",
    Number(row.meal_hot_dog || 0) ? `${row.meal_hot_dog} hot dog` : "",
    Number(row.treat_count || 0) ? `${row.treat_count} treat` : "",
    Number(row.beverage_count || 0) ? `${row.beverage_count} drink` : "",
  ].filter(Boolean);
}

/**
 * Food selection label used in admin rows, CSV, and bottom count groups.
 * Preset packs use the pack name; manual uses "Manual: …" item combos.
 */
export function summarizeFood(row: {
  food_mode?: string | null;
  food_pack?: string | null;
  meal_indian?: number | null;
  meal_quesadilla?: number | null;
  meal_hot_dog?: number | null;
  treat_count?: number | null;
  beverage_count?: number | null;
}): string {
  if (row.food_mode === "preset" && row.food_pack) {
    return packLabel(row.food_pack as FoodPack);
  }
  if (row.food_mode === "manual") {
    const parts = foodItemParts(row);
    return parts.length ? `Manual: ${parts.join(", ")}` : "Manual";
  }
  const parts = foodItemParts(row);
  return parts.length ? parts.join(", ") : "—";
}

function asCount(value: unknown, max: number): number | null {
  const raw = String(value ?? "").trim();
  // Reject decimals and non-digit strings (e.g. "1.5", "1e2").
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > max) return null;
  return n;
}

export function normalizeFoodSelection(body: Record<string, unknown>):
  | { ok: true; data: FoodSelection }
  | { ok: false; error: string } {
  const modeRaw = String(body.foodMode ?? "").trim().toLowerCase();
  if (modeRaw !== "preset" && modeRaw !== "manual") {
    return {
      ok: false,
      error: "Please choose a food pack or build your own selection.",
    };
  }

  if (modeRaw === "preset") {
    const pack = String(body.foodPack ?? "")
      .trim()
      .toUpperCase() as FoodPack;
    if (!(pack in FOOD_PACKS)) {
      return { ok: false, error: "Please select a food pack (A, B, C, or D)." };
    }
    const counts = FOOD_PACKS[pack];
    return {
      ok: true,
      data: {
        foodMode: "preset",
        foodPack: pack,
        mealIndian: counts.mealIndian,
        mealQuesadilla: counts.mealQuesadilla,
        mealHotDog: counts.mealHotDog,
        treatCount: counts.treatCount,
        beverageCount: counts.beverageCount,
      },
    };
  }

  const mealIndian = asCount(body.mealIndian, 2);
  const mealQuesadilla = asCount(body.mealQuesadilla, 2);
  const mealHotDog = asCount(body.mealHotDog, 2);
  const treatCount = asCount(body.treatCount, 1);
  const beverageCount = asCount(body.beverageCount, 1);

  if (
    mealIndian === null ||
    mealQuesadilla === null ||
    mealHotDog === null ||
    treatCount === null ||
    beverageCount === null
  ) {
    return {
      ok: false,
      error:
        "Food counts must be whole numbers within the family limits (no decimals).",
    };
  }

  const meals = mealIndian + mealQuesadilla + mealHotDog;
  if (meals > 2) {
    return {
      ok: false,
      error: "Manual selection allows at most 2 meals total per family.",
    };
  }
  if (treatCount > 1) {
    return { ok: false, error: "Manual selection allows at most 1 treat." };
  }
  if (beverageCount > 1) {
    return { ok: false, error: "Manual selection allows at most 1 drink." };
  }
  if (meals + treatCount + beverageCount < 1) {
    return {
      ok: false,
      error: "Please pick at least one food coupon item, or choose a pack.",
    };
  }

  return {
    ok: true,
    data: {
      foodMode: "manual",
      foodPack: null,
      mealIndian,
      mealQuesadilla,
      mealHotDog,
      treatCount,
      beverageCount,
    },
  };
}
