import type { FoodPack } from "@/lib/food";

/** Proposed Holiday Food Packages from the coupon distribution plan. */
export const PACK_LIMITS: Record<FoodPack, number> = {
  A: 120,
  B: 40,
  C: 120,
  D: 40,
};

/** Total household food packages across preset + manual. */
export const TOTAL_PACKAGE_LIMIT = 320;

/**
 * Loose coupons after initial package preparation (manual / larger-family pool).
 * From the Spiritas coupon distribution plan.
 */
export const LOOSE_ITEM_LIMITS = {
  mealIndian: 90,
  mealQuesadilla: 50,
  mealHotDog: 20,
  treatCount: 80,
  beverageCount: 80,
} as const;

/** Overall vendor coupon inventory ceilings (packages + loose combined). */
export const ITEM_LIMITS = {
  mealIndian: 450,
  mealQuesadilla: 250,
  mealHotDog: 100,
  treatCount: 400,
  beverageCount: 400,
} as const;

/** Shown whenever complimentary coupons are fully booked. */
export const BUY_AT_EVENT_NOTE =
  "You can still buy food during the event — complimentary coupon limits are reached.";
