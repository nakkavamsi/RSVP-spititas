"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FOOD_PACKS, summarizeFood, type FoodPack } from "@/lib/food";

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

function rowKey(id: number | string): string {
  return String(id);
}

export function AdminClient({ adminConfigured }: Props) {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<RsvpRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [publicSiteOpen, setPublicSiteOpen] = useState(true);
  const [togglingSite, setTogglingSite] = useState(false);

  const loadSiteStatus = useCallback(async () => {
    const response = await fetch("/api/admin/site-status");
    if (response.status === 401) {
      setAuthed(false);
      return;
    }
    if (!response.ok) return;
    const payload = (await response.json()) as { publicSiteOpen?: boolean };
    setPublicSiteOpen(payload.publicSiteOpen !== false);
  }, []);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/rsvps");
      if (response.status === 401) {
        setAuthed(false);
        setRows([]);
        setSelected(new Set());
        return;
      }
      const payload = (await response.json()) as { rows?: RsvpRow[] };
      setAuthed(true);
      const nextRows = payload.rows ?? [];
      setRows(nextRows);
      setSelected((prev) => {
        if (prev.size === 0) return prev;
        const valid = new Set(nextRows.map((row) => rowKey(row.id)));
        const kept = new Set<string>();
        for (const id of prev) {
          if (valid.has(id)) kept.add(id);
        }
        return kept;
      });
      await loadSiteStatus();
    } finally {
      setLoading(false);
    }
  }, [loadSiteStatus]);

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

  const searchNeedle = search.trim().toLowerCase();
  const visibleRows = useMemo(() => {
    if (!searchNeedle) return rows;
    return rows.filter((row) => {
      const haystack = [
        row.resident_name,
        row.address_unit,
        row.email,
        row.phone,
        row.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchNeedle);
    });
  }, [rows, searchNeedle]);

  const allSelected =
    visibleRows.length > 0 &&
    visibleRows.every((row) => selected.has(rowKey(row.id)));

  const selectedCount = useMemo(() => {
    let count = 0;
    for (const row of rows) {
      if (selected.has(rowKey(row.id))) count += 1;
    }
    return count;
  }, [rows, selected]);

  const mealSummary = useMemo(() => {
    const packs: Record<FoodPack, number> = { A: 0, B: 0, C: 0, D: 0 };
    let manualFamilies = 0;
    const items = {
      mealIndian: 0,
      mealQuesadilla: 0,
      mealHotDog: 0,
      treatCount: 0,
      beverageCount: 0,
    };
    const manualItems = {
      mealIndian: 0,
      mealQuesadilla: 0,
      mealHotDog: 0,
      treatCount: 0,
      beverageCount: 0,
    };

    for (const row of rows) {
      items.mealIndian += Number(row.meal_indian || 0);
      items.mealQuesadilla += Number(row.meal_quesadilla || 0);
      items.mealHotDog += Number(row.meal_hot_dog || 0);
      items.treatCount += Number(row.treat_count || 0);
      items.beverageCount += Number(row.beverage_count || 0);

      if (row.food_mode === "preset" && row.food_pack) {
        const pack = row.food_pack.toUpperCase() as FoodPack;
        if (pack in packs) packs[pack] += 1;
      } else if (row.food_mode === "manual") {
        manualFamilies += 1;
        manualItems.mealIndian += Number(row.meal_indian || 0);
        manualItems.mealQuesadilla += Number(row.meal_quesadilla || 0);
        manualItems.mealHotDog += Number(row.meal_hot_dog || 0);
        manualItems.treatCount += Number(row.treat_count || 0);
        manualItems.beverageCount += Number(row.beverage_count || 0);
      }
    }

    const totalMeals =
      items.mealIndian + items.mealQuesadilla + items.mealHotDog;
    const presetFamilies = packs.A + packs.B + packs.C + packs.D;

    return {
      packs,
      manualFamilies,
      presetFamilies,
      items,
      manualItems,
      totalMeals,
    };
  }, [rows]);

  function toggleAll(checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!checked) {
        for (const row of visibleRows) next.delete(rowKey(row.id));
        return next;
      }
      for (const row of visibleRows) next.add(rowKey(row.id));
      return next;
    });
  }

  function toggleRow(id: number | string, checked: boolean) {
    const key = rowKey(id);
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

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
    setSelected(new Set());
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
      const response = await fetch("/api/admin/rsvps", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true }),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error || "Could not clear responses.");
        return;
      }
      setRows([]);
      setSelected(new Set());
    } finally {
      setClearing(false);
    }
  }

  async function onDeleteSelected() {
    const ids = rows
      .filter((row) => selected.has(rowKey(row.id)))
      .map((row) => Number(row.id))
      .filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) {
      setError("Select at least one RSVP to delete.");
      return;
    }
    const label =
      ids.length === 1
        ? "Delete the selected RSVP? This cannot be undone."
        : `Delete ${ids.length} selected RSVPs? This cannot be undone.`;
    if (!window.confirm(label)) {
      return;
    }
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/rsvps", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const payload = (await response.json()) as {
        error?: string;
        deleted?: number;
      };
      if (!response.ok) {
        setError(payload.error || "Could not delete selected RSVPs.");
        return;
      }
      setSelected(new Set());
      await loadRows();
      setNotice(
        payload.deleted === 1
          ? "Deleted 1 RSVP."
          : `Deleted ${payload.deleted ?? ids.length} RSVPs.`,
      );
    } finally {
      setDeleting(false);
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

  async function onTogglePublicSite() {
    const nextOpen = !publicSiteOpen;
    const confirmLabel = nextOpen
      ? "Reopen the public RSVP form for residents?"
      : "Close the public RSVP form? Residents will see that online RSVP is closed, and new submissions will be blocked until you reopen it.";
    if (!window.confirm(confirmLabel)) return;

    setTogglingSite(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/site-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicSiteOpen: nextOpen }),
      });
      const payload = (await response.json()) as {
        error?: string;
        publicSiteOpen?: boolean;
      };
      if (!response.ok) {
        setError(payload.error || "Could not update public site status.");
        return;
      }
      setPublicSiteOpen(payload.publicSiteOpen !== false);
      setNotice(
        payload.publicSiteOpen === false
          ? "Public RSVP form is closed. Reopen anytime from admin."
          : "Public RSVP form is open again.",
      );
    } finally {
      setTogglingSite(false);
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
            {rows.length} responses · {totalGuests} guests ·{" "}
            {mealSummary.totalMeals} meals
            {searchNeedle
              ? ` · showing ${visibleRows.length} match${visibleRows.length === 1 ? "" : "es"}`
              : ""}
            {selectedCount > 0 ? ` · ${selectedCount} selected` : ""}
            {" · "}
            Public form: {publicSiteOpen ? "open" : "closed"}
          </p>
        </div>
        <div className="admin-actions">
          <button type="button" className="ghost-btn" onClick={goHome}>
            Home
          </button>
          <button
            type="button"
            className={publicSiteOpen ? "ghost-btn danger-btn" : "submit-btn"}
            onClick={onTogglePublicSite}
            disabled={togglingSite}
          >
            {togglingSite
              ? "Updating…"
              : publicSiteOpen
                ? "Close public RSVP"
                : "Reopen public RSVP"}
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
            onClick={onDeleteSelected}
            disabled={deleting || selectedCount === 0}
          >
            {deleting
              ? "Deleting…"
              : selectedCount === 0
                ? "Delete selected"
                : selectedCount === 1
                  ? "Delete selected"
                  : `Delete selected (${selectedCount})`}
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

      <section className="admin-meal-summary" aria-label="Meal selection totals">
        <h2>Meal selection totals</h2>
        <p className="hint">
          Counts cover all RSVPs (not just the search filter). Each resident’s
          Food column shows their combo plus what they picked.
        </p>
        <div className="admin-meal-grid">
          <div>
            <h3>Preset combo packs</h3>
            <ul>
              {(Object.keys(FOOD_PACKS) as FoodPack[]).map((pack) => (
                <li key={pack}>
                  <span>{FOOD_PACKS[pack].label}</span>
                  <strong>{mealSummary.packs[pack]}</strong>
                </li>
              ))}
              <li>
                <span>Preset families total</span>
                <strong>{mealSummary.presetFamilies}</strong>
              </li>
            </ul>
          </div>
          <div>
            <h3>Manual selections</h3>
            <ul>
              <li>
                <span>Manual families</span>
                <strong>{mealSummary.manualFamilies}</strong>
              </li>
              <li>
                <span>Indian (manual)</span>
                <strong>{mealSummary.manualItems.mealIndian}</strong>
              </li>
              <li>
                <span>Quesadilla (manual)</span>
                <strong>{mealSummary.manualItems.mealQuesadilla}</strong>
              </li>
              <li>
                <span>Hot dog (manual)</span>
                <strong>{mealSummary.manualItems.mealHotDog}</strong>
              </li>
              <li>
                <span>Treat (manual)</span>
                <strong>{mealSummary.manualItems.treatCount}</strong>
              </li>
              <li>
                <span>Drink (manual)</span>
                <strong>{mealSummary.manualItems.beverageCount}</strong>
              </li>
            </ul>
          </div>
          <div>
            <h3>All meals & coupons</h3>
            <ul>
              <li>
                <span>Total meals (Indian + quesadilla + hot dog)</span>
                <strong>{mealSummary.totalMeals}</strong>
              </li>
              <li>
                <span>Indian meals</span>
                <strong>{mealSummary.items.mealIndian}</strong>
              </li>
              <li>
                <span>Quesadillas</span>
                <strong>{mealSummary.items.mealQuesadilla}</strong>
              </li>
              <li>
                <span>Hot dogs</span>
                <strong>{mealSummary.items.mealHotDog}</strong>
              </li>
              <li>
                <span>Treats</span>
                <strong>{mealSummary.items.treatCount}</strong>
              </li>
              <li>
                <span>Drinks</span>
                <strong>{mealSummary.items.beverageCount}</strong>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <div className="field admin-search">
        <label htmlFor="adminSearch">Find an RSVP</label>
        <input
          id="adminSearch"
          type="search"
          placeholder="Search name, address, email, or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th className="select-col">
                <input
                  type="checkbox"
                  aria-label="Select all visible RSVPs"
                  checked={allSelected}
                  disabled={visibleRows.length === 0}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </th>
              <th>Full name</th>
              <th>Full address</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Adults</th>
              <th>Children</th>
              <th>Movie</th>
              <th>Food combo</th>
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
                <td colSpan={16}>No RSVPs yet.</td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={16}>No RSVPs match that search.</td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const key = rowKey(row.id);
                const isChecked = selected.has(key);
                return (
                  <tr key={key} className={isChecked ? "row-selected" : undefined}>
                    <td className="select-col">
                      <input
                        type="checkbox"
                        aria-label={`Select ${row.resident_name}`}
                        checked={isChecked}
                        onChange={(e) => toggleRow(row.id, e.target.checked)}
                      />
                    </td>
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
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
