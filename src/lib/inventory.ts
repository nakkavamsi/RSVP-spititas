import { FOOD_PACKS, type FoodPack, type FoodSelection } from "@/lib/food";
import { sql } from "@/lib/db";
import {
  ITEM_LIMITS,
  PACK_LIMITS,
  TOTAL_PACKAGE_LIMIT,
} from "@/lib/inventory-limits";

export { ITEM_LIMITS, PACK_LIMITS, TOTAL_PACKAGE_LIMIT };

export type InventoryUsage = {
  totalPackages: number;
  packs: Record<FoodPack, number>;
  items: {
    mealIndian: number;
    mealQuesadilla: number;
    mealHotDog: number;
    treatCount: number;
    beverageCount: number;
  };
};

export type PackAvailability = {
  pack: FoodPack;
  limit: number;
  used: number;
  remaining: number;
  available: boolean;
};

export type InventorySnapshot = {
  totalPackages: number;
  totalRemaining: number;
  packs: PackAvailability[];
  itemsRemaining: InventoryUsage["items"];
};

type UsageRow = {
  total_packages: number | string;
  pack_a: number | string;
  pack_b: number | string;
  pack_c: number | string;
  pack_d: number | string;
  meal_indian: number | string;
  meal_quesadilla: number | string;
  meal_hot_dog: number | string;
  treat_count: number | string;
  beverage_count: number | string;
};

function n(value: number | string | null | undefined): number {
  return Number(value || 0);
}

export async function loadInventoryUsage(): Promise<InventoryUsage> {
  const rows = await sql<UsageRow>(
    `select
       count(*)::int as total_packages,
       count(*) filter (where food_mode = 'preset' and food_pack = 'A')::int as pack_a,
       count(*) filter (where food_mode = 'preset' and food_pack = 'B')::int as pack_b,
       count(*) filter (where food_mode = 'preset' and food_pack = 'C')::int as pack_c,
       count(*) filter (where food_mode = 'preset' and food_pack = 'D')::int as pack_d,
       coalesce(sum(meal_indian), 0)::int as meal_indian,
       coalesce(sum(meal_quesadilla), 0)::int as meal_quesadilla,
       coalesce(sum(meal_hot_dog), 0)::int as meal_hot_dog,
       coalesce(sum(treat_count), 0)::int as treat_count,
       coalesce(sum(beverage_count), 0)::int as beverage_count
     from rsvps`,
  );
  const row = rows[0];
  return {
    totalPackages: n(row?.total_packages),
    packs: {
      A: n(row?.pack_a),
      B: n(row?.pack_b),
      C: n(row?.pack_c),
      D: n(row?.pack_d),
    },
    items: {
      mealIndian: n(row?.meal_indian),
      mealQuesadilla: n(row?.meal_quesadilla),
      mealHotDog: n(row?.meal_hot_dog),
      treatCount: n(row?.treat_count),
      beverageCount: n(row?.beverage_count),
    },
  };
}

function itemsFit(
  usage: InventoryUsage,
  need: {
    mealIndian: number;
    mealQuesadilla: number;
    mealHotDog: number;
    treatCount: number;
    beverageCount: number;
  },
): boolean {
  return (
    usage.items.mealIndian + need.mealIndian <= ITEM_LIMITS.mealIndian &&
    usage.items.mealQuesadilla + need.mealQuesadilla <=
      ITEM_LIMITS.mealQuesadilla &&
    usage.items.mealHotDog + need.mealHotDog <= ITEM_LIMITS.mealHotDog &&
    usage.items.treatCount + need.treatCount <= ITEM_LIMITS.treatCount &&
    usage.items.beverageCount + need.beverageCount <= ITEM_LIMITS.beverageCount
  );
}

export function isPackAvailable(
  usage: InventoryUsage,
  pack: FoodPack,
): boolean {
  if (usage.totalPackages >= TOTAL_PACKAGE_LIMIT) return false;
  if (usage.packs[pack] >= PACK_LIMITS[pack]) return false;
  return itemsFit(usage, FOOD_PACKS[pack]);
}

export function isSelectionAvailable(
  usage: InventoryUsage,
  selection: FoodSelection,
): { ok: true } | { ok: false; error: string } {
  if (usage.totalPackages >= TOTAL_PACKAGE_LIMIT) {
    return {
      ok: false,
      error: "Food coupons are out of order — the 400-family limit is reached.",
    };
  }

  if (selection.foodMode === "preset" && selection.foodPack) {
    const pack = selection.foodPack;
    if (usage.packs[pack] >= PACK_LIMITS[pack]) {
      return {
        ok: false,
        error: `${FOOD_PACKS[pack].label} is out of order (limit ${PACK_LIMITS[pack]}).`,
      };
    }
    if (!itemsFit(usage, selection)) {
      return {
        ok: false,
        error: `${FOOD_PACKS[pack].label} is out of order — not enough coupons left.`,
      };
    }
    return { ok: true };
  }

  if (!itemsFit(usage, selection)) {
    return {
      ok: false,
      error:
        "Manual selection is out of limit — not enough food coupons remain for that mix.",
    };
  }
  return { ok: true };
}

export function buildInventorySnapshot(
  usage: InventoryUsage,
): InventorySnapshot {
  const packs = (Object.keys(PACK_LIMITS) as FoodPack[]).map((pack) => {
    const limit = PACK_LIMITS[pack];
    const used = usage.packs[pack];
    const remaining = Math.max(0, limit - used);
    return {
      pack,
      limit,
      used,
      remaining,
      available: isPackAvailable(usage, pack),
    };
  });

  return {
    totalPackages: usage.totalPackages,
    totalRemaining: Math.max(0, TOTAL_PACKAGE_LIMIT - usage.totalPackages),
    packs,
    itemsRemaining: {
      mealIndian: Math.max(
        0,
        ITEM_LIMITS.mealIndian - usage.items.mealIndian,
      ),
      mealQuesadilla: Math.max(
        0,
        ITEM_LIMITS.mealQuesadilla - usage.items.mealQuesadilla,
      ),
      mealHotDog: Math.max(
        0,
        ITEM_LIMITS.mealHotDog - usage.items.mealHotDog,
      ),
      treatCount: Math.max(0, ITEM_LIMITS.treatCount - usage.items.treatCount),
      beverageCount: Math.max(
        0,
        ITEM_LIMITS.beverageCount - usage.items.beverageCount,
      ),
    },
  };
}

export async function getInventorySnapshot(): Promise<InventorySnapshot> {
  return buildInventorySnapshot(await loadInventoryUsage());
}
