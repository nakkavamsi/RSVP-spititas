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

/** Vendor coupon inventory ceilings. */
export const ITEM_LIMITS = {
  mealIndian: 450,
  mealQuesadilla: 250,
  mealHotDog: 100,
  treatCount: 500,
  beverageCount: 500,
} as const;
