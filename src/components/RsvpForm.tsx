"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FOOD_PACKS, type FoodPack } from "@/lib/food";
import {
  BUY_AT_EVENT_NOTE,
  LOOSE_ITEM_LIMITS,
  PACK_LIMITS,
  TOTAL_PACKAGE_LIMIT,
} from "@/lib/inventory-limits";
import {
  ADDRESS_EXAMPLE,
  ADDRESS_FORMAT_ERROR,
  ADDRESS_FORMAT_HINT,
  isValidResidentAddress,
} from "@/lib/rsvp";

type FormState = {
  residentName: string;
  addressUnit: string;
  email: string;
  phone: string;
  adults: string;
  children: string;
  stayingForMovie: "yes" | "no" | "";
  foodMode: "preset" | "manual" | "";
  foodPack: FoodPack | "";
  mealIndian: string;
  mealQuesadilla: string;
  mealHotDog: string;
  treatCount: string;
  beverageCount: string;
  notes: string;
  website: string;
};

type PackAvailability = {
  pack: FoodPack;
  limit: number;
  used: number;
  remaining: number;
  available: boolean;
};

type ItemRemaining = {
  mealIndian: number;
  mealQuesadilla: number;
  mealHotDog: number;
  treatCount: number;
  beverageCount: number;
};

type InventorySnapshot = {
  totalPackages: number;
  totalRemaining: number;
  packs: PackAvailability[];
  itemsRemaining: ItemRemaining;
  looseRemaining: ItemRemaining;
  looseAvailable: boolean;
  formTicket?: string;
  formIssuedAt?: number;
  /** @deprecated Prefer formTicket (single-use DB ticket). */
  formChallenge?: string;
};

const initial: FormState = {
  residentName: "",
  addressUnit: "",
  email: "",
  phone: "",
  adults: "1",
  children: "0",
  stayingForMovie: "",
  foodMode: "preset",
  foodPack: "",
  mealIndian: "0",
  mealQuesadilla: "0",
  mealHotDog: "0",
  treatCount: "0",
  beverageCount: "0",
  notes: "",
  website: "",
};

/** Digits only — no decimals, signs, or exponents. */
function wholeNumberInput(raw: string): string {
  return raw.replace(/\D/g, "");
}

function blockNonWholeNumberKeys(
  event: { key: string; preventDefault: () => void },
) {
  if (
    event.key === "." ||
    event.key === "," ||
    event.key === "e" ||
    event.key === "E" ||
    event.key === "+" ||
    event.key === "-"
  ) {
    event.preventDefault();
  }
}

export function RsvpForm() {
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [inventory, setInventory] = useState<InventorySnapshot | null>(null);
  const [formTicket, setFormTicket] = useState("");
  const [formIssuedAt, setFormIssuedAt] = useState(0);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateWholeNumber<
    K extends
      | "adults"
      | "children"
      | "mealIndian"
      | "mealQuesadilla"
      | "mealHotDog"
      | "treatCount"
      | "beverageCount",
  >(key: K, raw: string) {
    update(key, wholeNumberInput(raw));
  }

  async function refreshInventory(retry = true): Promise<{
    formTicket: string;
    formIssuedAt: number;
  } | null> {
    try {
      const response = await fetch("/api/food-availability", {
        cache: "no-store",
      });
      if (!response.ok) return null;
      const snapshot = (await response.json()) as InventorySnapshot & {
        bindPending?: boolean;
      };
      setInventory(snapshot);
      const ticket = String(
        snapshot.formTicket || snapshot.formChallenge || "",
      ).trim();
      const issuedAt = Number(snapshot.formIssuedAt || 0);
      setForm((prev) => {
        if (prev.foodMode !== "preset" || prev.foodPack === "") return prev;
        const current = snapshot.packs.find((p) => p.pack === prev.foodPack);
        if (current?.available) return prev;
        // Clear sold-out choice so the guest picks again — never auto-select.
        return { ...prev, foodPack: "" };
      });
      if (ticket && issuedAt > 0) {
        setFormTicket(ticket);
        setFormIssuedAt(issuedAt);
        return { formTicket: ticket, formIssuedAt: issuedAt };
      }
      // First response only sets the binder cookie — fetch again for a ticket.
      if (retry && (snapshot.bindPending || !ticket)) {
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        return refreshInventory(false);
      }
      return null;
    } catch {
      // Keep last known inventory on network blips.
      return null;
    }
  }

  useEffect(() => {
    void refreshInventory();
    // Renew the single-use ticket before the 30-minute server TTL while the
    // page stays open — no IP / network rate limiting.
    const intervalId = window.setInterval(() => {
      void refreshInventory();
    }, 10 * 60 * 1000);
    function onVisible() {
      if (document.visibilityState === "visible") {
        void refreshInventory();
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const packStatus = useMemo(() => {
    const map = new Map<FoodPack, PackAvailability>();
    for (const pack of inventory?.packs ?? []) {
      map.set(pack.pack, pack);
    }
    return map;
  }, [inventory]);

  const allPacksOut =
    inventory !== null && inventory.packs.every((pack) => !pack.available);
  const totalOut =
    inventory !== null && inventory.totalRemaining <= 0;
  const looseOut =
    inventory !== null && inventory.looseAvailable === false;
  const manualBlocked = totalOut || looseOut;
  const loose = inventory?.looseRemaining;

  const manualMeals = useMemo(() => {
    return (
      Number(form.mealIndian || 0) +
      Number(form.mealQuesadilla || 0) +
      Number(form.mealHotDog || 0)
    );
  }, [form.mealIndian, form.mealQuesadilla, form.mealHotDog]);

  const manualTreats = Number(form.treatCount || 0);
  const manualDrinks = Number(form.beverageCount || 0);
  const mealsOver = manualMeals > 2;
  const treatsOver = manualTreats > 1;
  const drinksOver = manualDrinks > 1;
  const manualOverLimit =
    form.foodMode === "manual" && (mealsOver || treatsOver || drinksOver);

  const selectedPackSoldOut =
    form.foodMode === "preset" &&
    form.foodPack !== "" &&
    packStatus.get(form.foodPack as FoodPack)?.available === false;

  const submitBlockers = useMemo(() => {
    const reasons: string[] = [];
    if (form.stayingForMovie === "") {
      reasons.push("Choose whether you are staying for the movie.");
    }
    if (form.foodMode === "") {
      reasons.push("Choose a preset pack or manual food selection.");
    }
    if (form.foodMode === "preset" && form.foodPack === "") {
      reasons.push(
        allPacksOut
          ? `All preset packs are fully booked. ${BUY_AT_EVENT_NOTE} Try manual selection if available.`
          : "Select a food pack (A, B, C, or D) above.",
      );
    }
    if (selectedPackSoldOut) {
      reasons.push("That food pack just sold out — please pick another.");
    }
    if (form.foodMode === "manual" && manualBlocked) {
      reasons.push(
        totalOut
          ? `Complimentary food coupons are fully booked. ${BUY_AT_EVENT_NOTE}`
          : `Loose coupons are fully booked. ${BUY_AT_EVENT_NOTE}`,
      );
    }
    if (manualOverLimit) {
      reasons.push(
        "Manual selection allows max 2 meals, 1 treat, and 1 drink per family.",
      );
    }
    if (!formTicket || !formIssuedAt) {
      reasons.push(
        "Form is still loading — wait a moment, or refresh the page if this stays.",
      );
    }
    return reasons;
  }, [
    form.stayingForMovie,
    form.foodMode,
    form.foodPack,
    allPacksOut,
    selectedPackSoldOut,
    manualBlocked,
    totalOut,
    manualOverLimit,
    formTicket,
    formIssuedAt,
  ]);

  const submitDisabled = submitting || submitBlockers.length > 0;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (submitBlockers.length > 0) {
      setError(submitBlockers[0] ?? "Please finish the required choices above.");
      return;
    }
    const nameParts = form.residentName.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) {
      setError("Please enter your resident full name (first and last name).");
      return;
    }
    if (!isValidResidentAddress(form.addressUnit)) {
      setError(ADDRESS_FORMAT_ERROR);
      return;
    }
    if (
      !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(
        form.email.trim(),
      )
    ) {
      setError("Please enter a valid email address (example: name@xxxx.com).");
      return;
    }
    if (!/^\d{10}$/.test(form.phone)) {
      setError("Please enter a 10-digit phone number.");
      return;
    }
    if (form.stayingForMovie !== "yes" && form.stayingForMovie !== "no") {
      setError("Please choose whether you are staying for the movie.");
      return;
    }
    if (form.foodMode !== "preset" && form.foodMode !== "manual") {
      setError("Please choose a preset pack or manual food selection.");
      return;
    }
    if (manualOverLimit) {
      setError(
        "Manual selection allows max 2 meals, 1 treat, and 1 drink per family.",
      );
      return;
    }
    if (form.foodMode === "preset" && form.foodPack === "") {
      setError(
        allPacksOut
          ? `All preset packs are fully booked. ${BUY_AT_EVENT_NOTE} You can also try manual selection if loose coupons remain.`
          : "Please select a food pack (A, B, C, or D).",
      );
      return;
    }
    if (manualBlocked && form.foodMode === "manual") {
      setError(
        totalOut
          ? `Complimentary food coupons are fully booked. ${BUY_AT_EVENT_NOTE}`
          : `Loose coupons are fully booked. ${BUY_AT_EVENT_NOTE}`,
      );
      return;
    }

    setSubmitting(true);
    try {
      let ticket = formTicket;
      let issuedAt = formIssuedAt;
      // Renew tickets that are approaching the 30-minute expiry so a long fill
      // still submits without asking the resident to reload.
      const ticketAgeMs = Date.now() - issuedAt;
      const needsTicketRefresh =
        !ticket || !issuedAt || ticketAgeMs > 20 * 60 * 1000;
      if (needsTicketRefresh) {
        const renewed = await refreshInventory();
        if (!renewed) {
          setError(
            "Please wait a moment for the form to finish loading, then try again.",
          );
          return;
        }
        ticket = renewed.formTicket;
        issuedAt = renewed.formIssuedAt;
        // Keep the minimum fill-time challenge honest after a late renew.
        await new Promise((resolve) => window.setTimeout(resolve, 2600));
      }

      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          adults: Number(form.adults),
          children: Number(form.children),
          stayingForMovie: form.stayingForMovie === "yes",
          mealIndian: Number(form.mealIndian),
          mealQuesadilla: Number(form.mealQuesadilla),
          mealHotDog: Number(form.mealHotDog),
          treatCount: Number(form.treatCount),
          beverageCount: Number(form.beverageCount),
          formTicket: ticket,
          formIssuedAt: issuedAt,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        alreadyRegistered?: boolean;
      };
      if (!response.ok) {
        setError(payload.error || "Something went wrong. Please try again.");
        await refreshInventory();
        return;
      }
      setAlreadyRegistered(payload.alreadyRegistered === true);
      setDone(true);
      setForm(initial);
      setFormTicket("");
      setFormIssuedAt(0);
      await refreshInventory();
    } catch {
      setError(
        "Network error. If you already submitted, wait a moment and try again with the same name, email, and phone — we’ll show your confirmation if it was saved.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="confirm-panel reveal" role="status">
        <p className="confirm-kicker">
          {alreadyRegistered ? "Already registered" : "RSVP successful"}
        </p>
        <h3>You’re all set</h3>
        <p>
          {alreadyRegistered
            ? "We already have your RSVP for the Spiritas Ranch Winter Holiday Event (it may have saved even if the confirmation page didn’t load last time)."
            : "Your RSVP was submitted successfully for the Spiritas Ranch Winter Holiday Event."}{" "}
          Please bring resident proof (such as a resident ID, lease, or utility
          bill) to pick up your food coupons at check-in.
        </p>
        <p>
          See you Saturday night — The Polar Express movie starts at 6:00 PM.
          Don’t forget to bring your own popcorn, chairs, blankets, or anything
          else that keeps you comfortable.
        </p>
        <p>
          Note: Alcohol is not allowed in public areas during the event.
        </p>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            setDone(false);
            setAlreadyRegistered(false);
          }}
        >
          Submit another RSVP
        </button>
      </div>
    );
  }

  return (
    <form className="rsvp-form reveal" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="residentName">
          Resident full name{" "}
          <span className="req" aria-hidden="true">*</span>
        </label>
        <input
          id="residentName"
          name="residentName"
          autoComplete="name"
          required
          aria-required="true"
          placeholder="First and last name"
          value={form.residentName}
          onChange={(e) => update("residentName", e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="addressUnit">
          Full address <span className="req" aria-hidden="true">*</span>
        </label>
        <input
          id="addressUnit"
          name="addressUnit"
          autoComplete="street-address"
          required
          aria-required="true"
          placeholder={ADDRESS_EXAMPLE}
          title={ADDRESS_FORMAT_HINT}
          value={form.addressUnit}
          onChange={(e) => update("addressUnit", e.target.value)}
        />
        <p className="hint">{ADDRESS_FORMAT_HINT}</p>
      </div>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="email">
            Email <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            placeholder="name@xxxx.com"
            pattern="[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}"
            title="Enter a valid email like name@xxxx.com"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="phone">
            Phone <span className="req" aria-hidden="true">*</span>
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            required
            aria-required="true"
            maxLength={10}
            pattern="[0-9]{10}"
            placeholder="10-digit number"
            title="Enter exactly 10 digits"
            value={form.phone}
            onChange={(e) =>
              update("phone", e.target.value.replace(/\D/g, "").slice(0, 10))
            }
          />
        </div>
      </div>
      <p className="hint">
        Full name (first and last), a valid email (name@xxxx.com), and a
        10-digit phone are all required. Each resident full name can only be
        used once.
      </p>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="adults">Adults</label>
          <input
            id="adults"
            name="adults"
            type="number"
            inputMode="numeric"
            min={0}
            max={50}
            step={1}
            required
            value={form.adults}
            onChange={(e) => updateWholeNumber("adults", e.target.value)}
            onKeyDown={blockNonWholeNumberKeys}
          />
        </div>
        <div className="field">
          <label htmlFor="children">Children</label>
          <input
            id="children"
            name="children"
            type="number"
            inputMode="numeric"
            min={0}
            max={50}
            step={1}
            required
            value={form.children}
            onChange={(e) => updateWholeNumber("children", e.target.value)}
            onKeyDown={blockNonWholeNumberKeys}
          />
        </div>
      </div>

      <fieldset className="movie-field">
        <legend>
          Staying for the movie?{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <div className="choice-row">
          <label className="choice">
            <input
              type="radio"
              name="stayingForMovie"
              value="yes"
              checked={form.stayingForMovie === "yes"}
              onChange={() => update("stayingForMovie", "yes")}
            />
            <span>Yes — The Polar Express movie at 6:00 PM</span>
          </label>
          <label className="choice">
            <input
              type="radio"
              name="stayingForMovie"
              value="no"
              checked={form.stayingForMovie === "no"}
              onChange={() => update("stayingForMovie", "no")}
            />
            <span>No — activities only</span>
          </label>
        </div>
      </fieldset>

      <fieldset className="food-field">
        <legend>
          Family food coupons{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <p className="hint food-hint">
          Required: pick a preset pack (A–D), or switch to manual and choose
          items (max 2 meals, 1 treat, 1 drink). Package caps follow the
          neighborhood plan (A {PACK_LIMITS.A}, B {PACK_LIMITS.B}, C{" "}
          {PACK_LIMITS.C}, D {PACK_LIMITS.D}; {TOTAL_PACKAGE_LIMIT} families
          total).
        </p>
        {inventory && !totalOut ? (
          <p className="hint food-stock" role="status">
            {inventory.totalRemaining} of {TOTAL_PACKAGE_LIMIT} family packages
            still available.
          </p>
        ) : null}
        {totalOut ? (
          <p className="form-error food-sold-out" role="alert">
            Complimentary food coupons are fully booked. {BUY_AT_EVENT_NOTE}
          </p>
        ) : null}
        {!totalOut && allPacksOut ? (
          <p className="hint food-sold-out" role="status">
            All preset packs are fully booked. {BUY_AT_EVENT_NOTE}
          </p>
        ) : null}

        <div className="choice-row mode-row">
          <label className={`choice ${allPacksOut ? "choice-disabled" : ""}`}>
            <input
              type="radio"
              name="foodMode"
              value="preset"
              checked={form.foodMode === "preset"}
              disabled={allPacksOut}
              onChange={() =>
                setForm((prev) => ({
                  ...prev,
                  foodMode: "preset",
                  foodPack: "",
                }))
              }
            />
            <span>Preset combo pack</span>
          </label>
          <label className={`choice ${manualBlocked ? "choice-disabled" : ""}`}>
            <input
              type="radio"
              name="foodMode"
              value="manual"
              checked={form.foodMode === "manual"}
              disabled={manualBlocked}
              onChange={() =>
                setForm((prev) => ({
                  ...prev,
                  foodMode: "manual",
                  foodPack: "",
                }))
              }
            />
            <span>
              Manual selection
              {manualBlocked ? " — fully booked" : ""}
            </span>
          </label>
        </div>

        {form.foodMode === "preset" ? (
          <div className="pack-grid" role="radiogroup" aria-label="Food packs">
            {(Object.keys(FOOD_PACKS) as FoodPack[]).map((pack) => {
              const info = FOOD_PACKS[pack];
              const status = packStatus.get(pack);
              const soldOut = status ? !status.available : false;
              return (
                <label
                  key={pack}
                  className={`pack-option accent-${info.accent} ${
                    form.foodPack === pack ? "selected" : ""
                  } ${soldOut ? "pack-sold-out" : ""}`}
                >
                  <input
                    type="radio"
                    name="foodPack"
                    value={pack}
                    checked={form.foodPack === pack}
                    disabled={soldOut}
                    onChange={() => update("foodPack", pack)}
                  />
                  <span className="pack-label">{info.label}</span>
                  <span className="pack-detail">{info.detail}</span>
                  <span className="pack-stock">
                    {soldOut
                      ? "Fully booked — buy food at the event"
                      : status
                        ? `${status.remaining} of ${status.limit} left`
                        : `Limit ${PACK_LIMITS[pack]}`}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="manual-food">
            <p className="hint food-stock" role="status">
              Loose coupon pool (after package prep): Indian{" "}
              {LOOSE_ITEM_LIMITS.mealIndian}, quesadilla{" "}
              {LOOSE_ITEM_LIMITS.mealQuesadilla}, hot dog{" "}
              {LOOSE_ITEM_LIMITS.mealHotDog}, treat{" "}
              {LOOSE_ITEM_LIMITS.treatCount}, drink{" "}
              {LOOSE_ITEM_LIMITS.beverageCount}.
            </p>
            {looseOut ? (
              <p className="form-error food-sold-out" role="alert">
                Loose coupons are fully booked. {BUY_AT_EVENT_NOTE}
              </p>
            ) : null}
            <div className="vendor-legend" aria-hidden="true">
              <span className="swatch indian">Indian · Bharath Drive In</span>
              <span className="swatch quesadilla">Quesadilla · Cheddr Wheels</span>
              <span className="swatch hotdog">Hot dog · PANKEBITES</span>
              <span className="swatch treat">Treat · PANKEBITES</span>
              <span className="swatch beverage">Drink · Dolce Grano</span>
            </div>
            <div className="field-grid manual-grid">
              <div className="field accent-indian">
                <label htmlFor="mealIndian">
                  Indian meals
                  {loose ? (
                    <span className="loose-left">
                      {loose.mealIndian <= 0
                        ? " · fully booked"
                        : ` · ${loose.mealIndian} loose left`}
                    </span>
                  ) : null}
                </label>
                <input
                  id="mealIndian"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(2, loose?.mealIndian ?? 2)}
                  step={1}
                  value={form.mealIndian}
                  disabled={(loose?.mealIndian ?? 1) <= 0}
                  onChange={(e) => updateWholeNumber("mealIndian", e.target.value)}
                  onKeyDown={blockNonWholeNumberKeys}
                />
              </div>
              <div className="field accent-quesadilla">
                <label htmlFor="mealQuesadilla">
                  Quesadillas
                  {loose ? (
                    <span className="loose-left">
                      {loose.mealQuesadilla <= 0
                        ? " · fully booked"
                        : ` · ${loose.mealQuesadilla} loose left`}
                    </span>
                  ) : null}
                </label>
                <input
                  id="mealQuesadilla"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(2, loose?.mealQuesadilla ?? 2)}
                  step={1}
                  value={form.mealQuesadilla}
                  disabled={(loose?.mealQuesadilla ?? 1) <= 0}
                  onChange={(e) =>
                    updateWholeNumber("mealQuesadilla", e.target.value)
                  }
                  onKeyDown={blockNonWholeNumberKeys}
                />
              </div>
              <div className="field accent-hotdog">
                <label htmlFor="mealHotDog">
                  Hot dogs
                  {loose ? (
                    <span className="loose-left">
                      {loose.mealHotDog <= 0
                        ? " · fully booked"
                        : ` · ${loose.mealHotDog} loose left`}
                    </span>
                  ) : null}
                </label>
                <input
                  id="mealHotDog"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(2, loose?.mealHotDog ?? 2)}
                  step={1}
                  value={form.mealHotDog}
                  disabled={(loose?.mealHotDog ?? 1) <= 0}
                  onChange={(e) => updateWholeNumber("mealHotDog", e.target.value)}
                  onKeyDown={blockNonWholeNumberKeys}
                />
              </div>
              <div className="field accent-treat">
                <label htmlFor="treatCount">
                  Treats
                  {loose ? (
                    <span className="loose-left">
                      {loose.treatCount <= 0
                        ? " · fully booked"
                        : ` · ${loose.treatCount} loose left`}
                    </span>
                  ) : null}
                </label>
                <input
                  id="treatCount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(1, loose?.treatCount ?? 1)}
                  step={1}
                  value={form.treatCount}
                  disabled={(loose?.treatCount ?? 1) <= 0}
                  onChange={(e) => updateWholeNumber("treatCount", e.target.value)}
                  onKeyDown={blockNonWholeNumberKeys}
                />
              </div>
              <div className="field accent-beverage">
                <label htmlFor="beverageCount">
                  Coffee / hot chocolate
                  {loose ? (
                    <span className="loose-left">
                      {loose.beverageCount <= 0
                        ? " · fully booked"
                        : ` · ${loose.beverageCount} loose left`}
                    </span>
                  ) : null}
                </label>
                <input
                  id="beverageCount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(1, loose?.beverageCount ?? 1)}
                  step={1}
                  value={form.beverageCount}
                  disabled={(loose?.beverageCount ?? 1) <= 0}
                  onChange={(e) =>
                    updateWholeNumber("beverageCount", e.target.value)
                  }
                  onKeyDown={blockNonWholeNumberKeys}
                />
              </div>
            </div>
            <p className={manualOverLimit ? "form-error" : "hint"}>
              Meals {manualMeals}/2 · Treats {manualTreats}/1 · Drinks{" "}
              {manualDrinks}/1
              {manualOverLimit
                ? ` — ${[
                    mealsOver ? "meals" : null,
                    treatsOver ? "treats" : null,
                    drinksOver ? "drinks" : null,
                  ]
                    .filter(Boolean)
                    .join(", ")} over the family limit; adjust before submitting.`
                : ""}
            </p>
          </div>
        )}
      </fieldset>

      <div className="field">
        <label htmlFor="notes">Notes/comments</label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={1000}
          placeholder="Optional"
          value={form.notes}
          onChange={(e) => update("notes", e.target.value)}
        />
      </div>

      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(e) => update("website", e.target.value)}
        />
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {submitBlockers.length > 0 && !submitting ? (
        <div className="submit-blockers" role="status" aria-live="polite">
          <p className="hint">Send RSVP stays off until you finish:</p>
          <ul>
            {submitBlockers.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        className="submit-btn"
        type="submit"
        disabled={submitDisabled}
        aria-disabled={submitDisabled}
        title={
          submitDisabled
            ? submitBlockers[0] || "Sending your RSVP…"
            : "Send your RSVP"
        }
      >
        {submitting ? "Sending…" : "Send RSVP"}
      </button>
    </form>
  );
}
