import type { FoodPack } from "@/lib/food";

/** Proposed Holiday Food Packages from the coupon distribution plan. */
export const PACK_LIMITS: Record<FoodPack, number> = {
  A: 150,
  B: 50,
  C: 150,
  D: 50,
};

/** Total household food packages across preset + manual. */
export const TOTAL_PACKAGE_LIMIT = 400;

/**
 * Loose coupons after initial package preparation (manual / larger-family pool).
 * From the Spiritas coupon distribution plan.
 */
export const LOOSE_ITEM_LIMITS = {
  mealIndian: 90,
  mealQuesadilla: 50,
  mealHotDog: 20,
  treatCount: 180,
  beverageCount: 180,
} as const;

/** Overall vendor coupon inventory ceilings (packages + loose combined). */
export const ITEM_LIMITS = {
  mealIndian: 450,
  mealQuesadilla: 250,
  mealHotDog: 100,
  treatCount: 500,
  beverageCount: 500,
} as const;

/** Shown whenever complimentary coupons are fully booked. */
export const BUY_AT_EVENT_NOTE =
  "You can still buy food during the event — complimentary coupon limits are reached.";
