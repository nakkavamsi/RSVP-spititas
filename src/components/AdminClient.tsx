"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { summarizeFood } from "@/lib/food";

type RsvpRow = {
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
  created_at: string;
};

type Props = {
  adminConfigured: boolean;
};

export function AdminClient({ adminConfigured }: Props) {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<RsvpRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/rsvps");
      if (response.status === 401) {
        setAuthed(false);
        setRows([]);
        return;
      }
      const payload = (await response.json()) as { rows?: RsvpRow[] };
      setAuthed(true);
      setRows(payload.rows ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      // Returning via back/forward must re-check the session (often after sign-out).
      if (event.persisted) {
        void loadRows();
      }
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [loadRows]);

  useEffect(() => {
    if (!authed) return;
    function signOutOnLeave() {
      void fetch("/api/admin/logout", { method: "POST", keepalive: true });
    }
    window.addEventListener("pagehide", signOutOnLeave);
    return () => window.removeEventListener("pagehide", signOutOnLeave);
  }, [authed]);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      const payload = (await response.json()) as { error?: string };
      setError(payload.error || "Login failed.");
      return;
    }
    setPassword("");
    setAuthed(true);
    await loadRows();
  }

  async function onLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setRows([]);
  }

  async function goHome() {
    await onLogout();
    window.location.assign("/");
  }

  async function onClearData() {
    if (
      !window.confirm(
        "Delete all RSVP responses? This cannot be undone.",
      )
    ) {
      return;
    }
    setClearing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/rsvps", { method: "DELETE" });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error || "Could not clear responses.");
        return;
      }
      setRows([]);
    } finally {
      setClearing(false);
    }
  }

  async function onEmailCsv() {
    if (
      !window.confirm(
        "Email the current RSVP CSV to spiritasranch.socialcommittee@gmail.com?",
      )
    ) {
      return;
    }
    setEmailing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/email-csv", { method: "POST" });
      const payload = (await response.json()) as {
        error?: string;
        to?: string;
        rowCount?: number;
      };
      if (!response.ok) {
        setError(payload.error || "Could not email the CSV.");
        return;
      }
      setNotice(
        `CSV emailed to ${payload.to ?? "the committee"} (${payload.rowCount ?? 0} rows).`,
      );
    } finally {
      setEmailing(false);
    }
  }

  if (!authed) {
    return (
      <div className="admin-shell">
        <form className="admin-login" onSubmit={onLogin}>
          <h1>RSVP admin</h1>
          <p>Enter the shared password to view responses and download CSV.</p>
          {!adminConfigured ? (
            <p className="sample-banner" role="status">
              Admin login is disabled until the organizer password secret is
              configured.
            </p>
          ) : null}
          <label htmlFor="adminPassword">Password</label>
          <input
            id="adminPassword"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={!adminConfigured}
          />
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            className="submit-btn"
            disabled={!adminConfigured}
          >
            Unlock
          </button>
          <button type="button" className="ghost-btn" onClick={goHome}>
            Home
          </button>
        </form>
      </div>
    );
  }

  const totalGuests = rows.reduce(
    (sum, row) => sum + Number(row.adults) + Number(row.children),
    0,
  );

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <h1>Winter Holiday RSVPs</h1>
          <p>
            {rows.length} responses · {totalGuests} guests
          </p>
        </div>
        <div className="admin-actions">
          <button type="button" className="ghost-btn" onClick={goHome}>
            Home
          </button>
          <a className="submit-btn" href="/api/admin/csv">
            Download CSV
          </a>
          <button
            type="button"
            className="ghost-btn"
            onClick={onEmailCsv}
            disabled={emailing}
          >
            {emailing ? "Emailing…" : "Email CSV"}
          </button>
          <button
            type="button"
            className="ghost-btn"
            onClick={onClearData}
            disabled={clearing || rows.length === 0}
          >
            {clearing ? "Clearing…" : "Clear all"}
          </button>
          <button type="button" className="ghost-btn" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="hint" role="status">
          {notice}
        </p>
      ) : null}

      {loading ? <p className="hint">Loading…</p> : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Full name</th>
              <th>Full address</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Adults</th>
              <th>Children</th>
              <th>Movie</th>
              <th>Food</th>
              <th>Indian</th>
              <th>Quesadilla</th>
              <th>Hot dog</th>
              <th>Treat</th>
              <th>Drink</th>
              <th>Notes</th>
              <th>Submitted</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={15}>No RSVPs yet.</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={String(row.id)}>
                  <td>{row.resident_name}</td>
                  <td>{row.address_unit}</td>
                  <td>{row.email || "—"}</td>
                  <td>{row.phone || "—"}</td>
                  <td>{row.adults}</td>
                  <td>{row.children}</td>
                  <td>{row.staying_for_movie ? "Yes" : "No"}</td>
                  <td>{summarizeFood(row)}</td>
                  <td>{row.meal_indian}</td>
                  <td>{row.meal_quesadilla}</td>
                  <td>{row.meal_hot_dog}</td>
                  <td>{row.treat_count}</td>
                  <td>{row.beverage_count}</td>
                  <td>{row.notes || "—"}</td>
                  <td>
                    {new Date(row.created_at).toLocaleString("en-US", {
                      timeZone: "America/Chicago",
                    })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
