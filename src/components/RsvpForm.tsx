"use client";

import { FormEvent, useState } from "react";

type FormState = {
  residentName: string;
  addressUnit: string;
  email: string;
  phone: string;
  adults: string;
  children: string;
  stayingForMovie: "yes" | "no";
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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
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
          chocolate under the lights.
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
    <form className="rsvp-form reveal" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="residentName">Resident name</label>
        <input
          id="residentName"
          name="residentName"
          autoComplete="name"
          required
          value={form.residentName}
          onChange={(e) => update("residentName", e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="addressUnit">Address / unit</label>
        <input
          id="addressUnit"
          name="addressUnit"
          autoComplete="street-address"
          required
          placeholder="Street, lot, or unit"
          value={form.addressUnit}
          onChange={(e) => update("addressUnit", e.target.value)}
        />
      </div>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        </div>
      </div>
      <p className="hint">Provide email, phone, or both.</p>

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

      <button className="submit-btn" type="submit" disabled={submitting}>
        {submitting ? "Sending…" : "Send RSVP"}
      </button>
    </form>
  );
}
