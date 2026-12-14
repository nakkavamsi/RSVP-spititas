"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  formatRatingOrNa,
  type FeedbackRow,
  type FeedbackSummary,
  type FeedbackVendor,
} from "@/lib/feedback";

type Props = {
  onUnauthorized: () => void;
};

export function AdminFeedbackPanel({ onUnauthorized }: Props) {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [vendors, setVendors] = useState<FeedbackVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newVendorName, setNewVendorName] = useState("");
  const [renameDrafts, setRenameDrafts] = useState<Record<string, string>>({});
  const [savingVendor, setSavingVendor] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [feedbackRes, vendorsRes] = await Promise.all([
        fetch("/api/admin/feedback"),
        fetch("/api/admin/vendors"),
      ]);
      if (feedbackRes.status === 401 || vendorsRes.status === 401) {
        onUnauthorized();
        return;
      }
      if (!feedbackRes.ok || !vendorsRes.ok) {
        setError("Could not load feedback.");
        return;
      }
      const feedbackPayload = (await feedbackRes.json()) as {
        rows?: FeedbackRow[];
        summary?: FeedbackSummary;
      };
      const vendorsPayload = (await vendorsRes.json()) as {
        vendors?: FeedbackVendor[];
      };
      const nextVendors = vendorsPayload.vendors ?? [];
      setRows(feedbackPayload.rows ?? []);
      setSummary(feedbackPayload.summary ?? null);
      setVendors(nextVendors);
      setRenameDrafts(
        Object.fromEntries(
          nextVendors.map((vendor) => [String(vendor.id), vendor.name]),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function postVendor(body: Record<string, unknown>) {
    setSavingVendor(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error || "Could not update vendors.");
        return;
      }
      await loadAll();
      setNotice("Vendor list updated.");
    } finally {
      setSavingVendor(false);
    }
  }

  async function onAddVendor(event: FormEvent) {
    event.preventDefault();
    await postVendor({ action: "create", name: newVendorName });
    setNewVendorName("");
  }

  return (
    <div className="admin-feedback-panel">
      <div className="admin-actions" style={{ marginBottom: "1rem" }}>
        <a className="submit-btn" href="/api/admin/feedback/csv">
          Download feedback CSV
        </a>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => void loadAll()}
          disabled={loading}
        >
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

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

      <section className="admin-meal-summary" aria-label="Feedback averages">
        <h2>Feedback averages</h2>
        <ul className="admin-meal-value-list">
          <li>
            <span>Total responses</span>
            <strong>({summary?.responseCount ?? 0})</strong>
          </li>
          <li>
            <span>Future event ideas shared</span>
            <strong>
              (
              {
                rows.filter((row) => Boolean(row.future_event_ideas?.trim()))
                  .length
              }
              )
            </strong>
          </li>
          <li>
            <span>Overall event average</span>
            <strong>
              ({summary?.overallAverage == null ? "—" : summary.overallAverage})
            </strong>
          </li>
          <li>
            <span>
              Organizing and coordinating an event as a social committee
              average
            </span>
            <strong>
              (
              {summary?.committeeAverage == null
                ? "—"
                : summary.committeeAverage}
              )
            </strong>
          </li>
          <li>
            <span>Outdoor movie average</span>
            <strong>
              ({summary?.movieAverage == null ? "—" : summary.movieAverage})
            </strong>
          </li>
          {(summary?.vendors ?? []).map((vendor) => (
            <li key={`${vendor.vendorId}-${vendor.vendorName}`}>
              <span>{vendor.vendorName}</span>
              <strong>
                (
                {vendor.averageRating == null
                  ? "—"
                  : `${vendor.averageRating} · ${vendor.responseCount}`}
                )
              </strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-vendor-editor" aria-label="Editable vendors">
        <h2>Vendors on the feedback form</h2>
        <p className="hint">
          Add, rename, or remove vendors shown on the public feedback page.
          Removing hides them from new responses; past ratings keep the name
          snapshot.
        </p>
        <form className="admin-vendor-add" onSubmit={onAddVendor}>
          <label htmlFor="newVendorName">Add vendor</label>
          <div className="admin-vendor-add-row">
            <input
              id="newVendorName"
              value={newVendorName}
              onChange={(e) => setNewVendorName(e.target.value)}
              placeholder="Vendor name"
              required
              maxLength={120}
            />
            <button
              type="submit"
              className="submit-btn"
              disabled={savingVendor || newVendorName.trim().length < 2}
            >
              Add
            </button>
          </div>
        </form>
        <ul className="admin-vendor-list">
          {vendors.map((vendor) => (
            <li key={vendor.id}>
              <input
                aria-label={`Rename ${vendor.name}`}
                value={renameDrafts[String(vendor.id)] ?? vendor.name}
                onChange={(e) =>
                  setRenameDrafts((prev) => ({
                    ...prev,
                    [String(vendor.id)]: e.target.value,
                  }))
                }
                maxLength={120}
              />
              <div className="admin-vendor-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={savingVendor}
                  onClick={() =>
                    void postVendor({
                      action: "rename",
                      id: vendor.id,
                      name: renameDrafts[String(vendor.id)] ?? vendor.name,
                    })
                  }
                >
                  Rename
                </button>
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={savingVendor}
                  onClick={() =>
                    void postVendor({
                      action: vendor.active ? "deactivate" : "activate",
                      id: vendor.id,
                    })
                  }
                >
                  {vendor.active ? "Remove" : "Restore"}
                </button>
              </div>
              {!vendor.active ? (
                <span className="hint">Hidden from public form</span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Submitted</th>
              <th>Overall</th>
              <th>
                Organizing and coordinating an event as a social committee
              </th>
              <th>Organizing comment</th>
              <th>Movie</th>
              <th>Movie comment</th>
              <th>Vendors</th>
              <th>General comments</th>
              <th>Future event ideas</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9}>No feedback yet.</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={String(row.id)}>
                  <td>
                    {new Date(row.created_at).toLocaleString("en-US", {
                      timeZone: "America/Chicago",
                    })}
                  </td>
                  <td>{row.overall_rating}</td>
                  <td>{row.committee_rating}</td>
                  <td>{row.committee_comment || "—"}</td>
                  <td>{formatRatingOrNa(row.movie_rating)}</td>
                  <td>{row.movie_comment || "—"}</td>
                  <td>
                    <ul className="feedback-vendor-cell">
                      {row.vendors.map((vendor, index) => (
                        <li key={`${row.id}-${index}`}>
                          <strong>
                            {vendor.vendor_name}:{" "}
                            {formatRatingOrNa(vendor.rating)}
                          </strong>
                          {vendor.comment ? ` — ${vendor.comment}` : ""}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td>{row.general_comments || "—"}</td>
                  <td>{row.future_event_ideas || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {rows.some((row) => Boolean(row.future_event_ideas?.trim())) ? (
        <section
          className="admin-meal-summary"
          aria-label="Future event ideas"
        >
          <h2>Future event ideas</h2>
          <ul className="admin-meal-value-list">
            {rows
              .filter((row) => Boolean(row.future_event_ideas?.trim()))
              .map((row) => (
                <li key={`future-${row.id}`}>
                  <span>{row.future_event_ideas}</span>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
