"use client";

import { FormEvent, useMemo, useState } from "react";
import { FOOD_PACKS, type FoodPack } from "@/lib/food";

type FormState = {
  residentName: string;
  addressUnit: string;
  email: string;
  phone: string;
  adults: string;
  children: string;
  stayingForMovie: "yes" | "no";
  foodMode: "preset" | "manual";
  foodPack: FoodPack | "";
  mealIndian: string;
  mealQuesadilla: string;
  mealHotDog: string;
  treatCount: string;
  beverageCount: string;
  notes: string;
  website: string;
};

const initial: FormState = {
  residentName: "",
  addressUnit: "",
  email: "",
  phone: "",
  adults: "1",
  children: "0",
  stayingForMovie: "yes",
  foodMode: "preset",
  foodPack: "A",
  mealIndian: "0",
  mealQuesadilla: "0",
  mealHotDog: "0",
  treatCount: "0",
  beverageCount: "0",
  notes: "",
  website: "",
};

export function RsvpForm() {
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (manualOverLimit) {
      setError(
        "Manual selection allows max 2 meals, 1 treat, and 1 drink per family.",
      );
      return;
    }
    setSubmitting(true);
    try {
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
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error || "Something went wrong. Please try again.");
        return;
      }
      setDone(true);
      setForm(initial);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="confirm-panel reveal" role="status">
        <p className="confirm-kicker">You’re on the list</p>
        <h3>See you Saturday night</h3>
        <p>
          Thanks for RSVPing to the Spiritas Ranch Winter Holiday Event. Bring
          neighbors, settle in for The Polar Express at 6:00 PM, and enjoy hot
          chocolate under the lights. We’ll have your food coupons ready at
          check-in.
        </p>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => setDone(false)}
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
          Resident name <span className="req" aria-hidden="true">*</span>
        </label>
        <input
          id="residentName"
          name="residentName"
          autoComplete="name"
          required
          aria-required="true"
          value={form.residentName}
          onChange={(e) => update("residentName", e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="addressUnit">
          Address / unit <span className="req" aria-hidden="true">*</span>
        </label>
        <input
          id="addressUnit"
          name="addressUnit"
          autoComplete="street-address"
          required
          aria-required="true"
          placeholder="Street, lot, or unit"
          value={form.addressUnit}
          onChange={(e) => update("addressUnit", e.target.value)}
        />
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
            autoComplete="tel"
            required
            aria-required="true"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        </div>
      </div>
      <p className="hint">
        Name, address, email, and phone are all required.
      </p>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="adults">Adults</label>
          <input
            id="adults"
            name="adults"
            type="number"
            min={0}
            max={50}
            required
            value={form.adults}
            onChange={(e) => update("adults", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="children">Children</label>
          <input
            id="children"
            name="children"
            type="number"
            min={0}
            max={50}
            required
            value={form.children}
            onChange={(e) => update("children", e.target.value)}
          />
        </div>
      </div>

      <fieldset className="movie-field">
        <legend>Staying for the movie?</legend>
        <div className="choice-row">
          <label className="choice">
            <input
              type="radio"
              name="stayingForMovie"
              value="yes"
              checked={form.stayingForMovie === "yes"}
              onChange={() => update("stayingForMovie", "yes")}
            />
            <span>Yes — The Polar Express at 6:00 PM</span>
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
        <legend>Family food coupons</legend>
        <p className="hint food-hint">
          One choice per household: a preset pack, or build your own within
          limits (max 2 meals, 1 treat, 1 drink).
        </p>

        <div className="choice-row mode-row">
          <label className="choice">
            <input
              type="radio"
              name="foodMode"
              value="preset"
              checked={form.foodMode === "preset"}
              onChange={() => update("foodMode", "preset")}
            />
            <span>Preset combo pack</span>
          </label>
          <label className="choice">
            <input
              type="radio"
              name="foodMode"
              value="manual"
              checked={form.foodMode === "manual"}
              onChange={() => update("foodMode", "manual")}
            />
            <span>Manual selection</span>
          </label>
        </div>

        {form.foodMode === "preset" ? (
          <div className="pack-grid" role="radiogroup" aria-label="Food packs">
            {(Object.keys(FOOD_PACKS) as FoodPack[]).map((pack) => {
              const info = FOOD_PACKS[pack];
              return (
                <label
                  key={pack}
                  className={`pack-option accent-${info.accent} ${
                    form.foodPack === pack ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="foodPack"
                    value={pack}
                    checked={form.foodPack === pack}
                    onChange={() => update("foodPack", pack)}
                  />
                  <span className="pack-label">{info.label}</span>
                  <span className="pack-detail">{info.detail}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="manual-food">
            <div className="vendor-legend" aria-hidden="true">
              <span className="swatch indian">Indian · Bharath Drive In</span>
              <span className="swatch quesadilla">Quesadilla · Cheddr Wheels</span>
              <span className="swatch hotdog">Hot dog · PANKEBITES</span>
              <span className="swatch treat">Treat · PANKEBITES</span>
              <span className="swatch beverage">Drink · Dolce Grano</span>
            </div>
            <div className="field-grid manual-grid">
              <div className="field accent-indian">
                <label htmlFor="mealIndian">Indian meals</label>
                <input
                  id="mealIndian"
                  type="number"
                  min={0}
                  max={2}
                  value={form.mealIndian}
                  onChange={(e) => update("mealIndian", e.target.value)}
                />
              </div>
              <div className="field accent-quesadilla">
                <label htmlFor="mealQuesadilla">Quesadillas</label>
                <input
                  id="mealQuesadilla"
                  type="number"
                  min={0}
                  max={2}
                  value={form.mealQuesadilla}
                  onChange={(e) => update("mealQuesadilla", e.target.value)}
                />
              </div>
              <div className="field accent-hotdog">
                <label htmlFor="mealHotDog">Hot dogs</label>
                <input
                  id="mealHotDog"
                  type="number"
                  min={0}
                  max={2}
                  value={form.mealHotDog}
                  onChange={(e) => update("mealHotDog", e.target.value)}
                />
              </div>
              <div className="field accent-treat">
                <label htmlFor="treatCount">Treats</label>
                <input
                  id="treatCount"
                  type="number"
                  min={0}
                  max={1}
                  value={form.treatCount}
                  onChange={(e) => update("treatCount", e.target.value)}
                />
              </div>
              <div className="field accent-beverage">
                <label htmlFor="beverageCount">Coffee / hot chocolate</label>
                <input
                  id="beverageCount"
                  type="number"
                  min={0}
                  max={1}
                  value={form.beverageCount}
                  onChange={(e) => update("beverageCount", e.target.value)}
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
        <label htmlFor="notes">Notes (dietary or other)</label>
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

      <button
        className="submit-btn"
        type="submit"
        disabled={submitting || manualOverLimit}
      >
        {submitting ? "Sending…" : "Send RSVP"}
      </button>
    </form>
  );
}
