import { FOOD_PACKS, type FoodPack, type FoodSelection } from "@/lib/food";
import { sql } from "@/lib/db";
import {
  BUY_AT_EVENT_NOTE,
  ITEM_LIMITS,
  LOOSE_ITEM_LIMITS,
  PACK_LIMITS,
  TOTAL_PACKAGE_LIMIT,
} from "@/lib/inventory-limits";

export {
  BUY_AT_EVENT_NOTE,
  ITEM_LIMITS,
  LOOSE_ITEM_LIMITS,
  PACK_LIMITS,
  TOTAL_PACKAGE_LIMIT,
};

export type ItemCounts = {
  mealIndian: number;
  mealQuesadilla: number;
  mealHotDog: number;
  treatCount: number;
  beverageCount: number;
};

export type InventoryUsage = {
  totalPackages: number;
  packs: Record<FoodPack, number>;
  /** All RSVPs (preset + manual) item totals. */
  items: ItemCounts;
  /** Manual-mode only — draws from the loose coupon pool. */
  loose: ItemCounts;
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
  itemsRemaining: ItemCounts;
  looseRemaining: ItemCounts;
  looseAvailable: boolean;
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
  loose_meal_indian: number | string;
  loose_meal_quesadilla: number | string;
  loose_meal_hot_dog: number | string;
  loose_treat_count: number | string;
  loose_beverage_count: number | string;
};

function n(value: number | string | null | undefined): number {
  return Number(value || 0);
}

export async function loadInventoryUsage(
  excludeRsvpId?: number | string,
): Promise<InventoryUsage> {
  const exclude =
    excludeRsvpId === undefined || excludeRsvpId === null
      ? null
      : String(excludeRsvpId);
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
       coalesce(sum(beverage_count), 0)::int as beverage_count,
       coalesce(sum(meal_indian) filter (where food_mode = 'manual'), 0)::int as loose_meal_indian,
       coalesce(sum(meal_quesadilla) filter (where food_mode = 'manual'), 0)::int as loose_meal_quesadilla,
       coalesce(sum(meal_hot_dog) filter (where food_mode = 'manual'), 0)::int as loose_meal_hot_dog,
       coalesce(sum(treat_count) filter (where food_mode = 'manual'), 0)::int as loose_treat_count,
       coalesce(sum(beverage_count) filter (where food_mode = 'manual'), 0)::int as loose_beverage_count
     from rsvps
     where ($1::text is null or id::text <> $1)`,
    [exclude],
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
    loose: {
      mealIndian: n(row?.loose_meal_indian),
      mealQuesadilla: n(row?.loose_meal_quesadilla),
      mealHotDog: n(row?.loose_meal_hot_dog),
      treatCount: n(row?.loose_treat_count),
      beverageCount: n(row?.loose_beverage_count),
    },
  };
}

function vendorItemsFit(usage: InventoryUsage, need: ItemCounts): boolean {
  return (
    usage.items.mealIndian + need.mealIndian <= ITEM_LIMITS.mealIndian &&
    usage.items.mealQuesadilla + need.mealQuesadilla <=
      ITEM_LIMITS.mealQuesadilla &&
    usage.items.mealHotDog + need.mealHotDog <= ITEM_LIMITS.mealHotDog &&
    usage.items.treatCount + need.treatCount <= ITEM_LIMITS.treatCount &&
    usage.items.beverageCount + need.beverageCount <= ITEM_LIMITS.beverageCount
  );
}

function looseItemsFit(usage: InventoryUsage, need: ItemCounts): boolean {
  return (
    usage.loose.mealIndian + need.mealIndian <= LOOSE_ITEM_LIMITS.mealIndian &&
    usage.loose.mealQuesadilla + need.mealQuesadilla <=
      LOOSE_ITEM_LIMITS.mealQuesadilla &&
    usage.loose.mealHotDog + need.mealHotDog <= LOOSE_ITEM_LIMITS.mealHotDog &&
    usage.loose.treatCount + need.treatCount <= LOOSE_ITEM_LIMITS.treatCount &&
    usage.loose.beverageCount + need.beverageCount <=
      LOOSE_ITEM_LIMITS.beverageCount
  );
}

export function isPackAvailable(
  usage: InventoryUsage,
  pack: FoodPack,
): boolean {
  if (usage.totalPackages >= TOTAL_PACKAGE_LIMIT) return false;
  if (usage.packs[pack] >= PACK_LIMITS[pack]) return false;
  // Package slots are pre-allocated in the plan; still respect overall vendor stock.
  return vendorItemsFit(usage, FOOD_PACKS[pack]);
}

export function isSelectionAvailable(
  usage: InventoryUsage,
  selection: FoodSelection,
): { ok: true } | { ok: false; error: string } {
  if (usage.totalPackages >= TOTAL_PACKAGE_LIMIT) {
    return {
      ok: false,
      error: `Complimentary food coupons are fully booked. ${BUY_AT_EVENT_NOTE}`,
    };
  }

  if (selection.foodMode === "preset" && selection.foodPack) {
    const pack = selection.foodPack;
    if (usage.packs[pack] >= PACK_LIMITS[pack]) {
      return {
        ok: false,
        error: `${FOOD_PACKS[pack].label} is fully booked. ${BUY_AT_EVENT_NOTE}`,
      };
    }
    if (!vendorItemsFit(usage, selection)) {
      return {
        ok: false,
        error: `${FOOD_PACKS[pack].label} coupons are fully booked. ${BUY_AT_EVENT_NOTE}`,
      };
    }
    return { ok: true };
  }

  if (!looseItemsFit(usage, selection)) {
    return {
      ok: false,
      error: `Loose coupons for that mix are fully booked. ${BUY_AT_EVENT_NOTE}`,
    };
  }
  if (!vendorItemsFit(usage, selection)) {
    return {
      ok: false,
      error: `Vendor coupon stock for that mix is fully booked. ${BUY_AT_EVENT_NOTE}`,
    };
  }
  return { ok: true };
}

function remainingAgainst(
  used: ItemCounts,
  limits: ItemCounts,
): ItemCounts {
  return {
    mealIndian: Math.max(0, limits.mealIndian - used.mealIndian),
    mealQuesadilla: Math.max(0, limits.mealQuesadilla - used.mealQuesadilla),
    mealHotDog: Math.max(0, limits.mealHotDog - used.mealHotDog),
    treatCount: Math.max(0, limits.treatCount - used.treatCount),
    beverageCount: Math.max(0, limits.beverageCount - used.beverageCount),
  };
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

  const looseRemaining = remainingAgainst(usage.loose, LOOSE_ITEM_LIMITS);
  const looseAvailable =
    usage.totalPackages < TOTAL_PACKAGE_LIMIT &&
    Object.values(looseRemaining).some((count) => count > 0);

  return {
    totalPackages: usage.totalPackages,
    totalRemaining: Math.max(0, TOTAL_PACKAGE_LIMIT - usage.totalPackages),
    packs,
    itemsRemaining: remainingAgainst(usage.items, ITEM_LIMITS),
    looseRemaining,
    looseAvailable,
  };
}

export async function getInventorySnapshot(): Promise<InventorySnapshot> {
  return buildInventorySnapshot(await loadInventoryUsage());
}
