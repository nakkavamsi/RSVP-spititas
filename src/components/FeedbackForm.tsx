"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  RATING_NA_VALUE,
  type FeedbackVendor,
} from "@/lib/feedback";

type VendorDraft = {
  rating: string;
  comment: string;
};

type LoadState = {
  vendors: FeedbackVendor[];
  formTicket: string;
  formIssuedAt: number;
};

const RATING_OPTIONS = [1, 2, 3, 4, 5] as const;

function emptyVendorDraft(): VendorDraft {
  return { rating: "", comment: "" };
}

export function FeedbackForm() {
  const [vendors, setVendors] = useState<FeedbackVendor[]>([]);
  const [vendorDrafts, setVendorDrafts] = useState<Record<string, VendorDraft>>(
    {},
  );
  const [overallRating, setOverallRating] = useState("");
  const [committeeRating, setCommitteeRating] = useState("");
  const [committeeComment, setCommitteeComment] = useState("");
  const [movieRating, setMovieRating] = useState("");
  const [movieComment, setMovieComment] = useState("");
  const [generalComments, setGeneralComments] = useState("");
  const [futureEventIdeas, setFutureEventIdeas] = useState("");
  const [website, setWebsite] = useState("");
  const [formTicket, setFormTicket] = useState("");
  const [formIssuedAt, setFormIssuedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadForm(retry = true): Promise<LoadState | null> {
    try {
      const response = await fetch("/api/feedback", { cache: "no-store" });
      if (!response.ok) return null;
      const payload = (await response.json()) as {
        publicFeedbackOpen?: boolean;
        vendors?: FeedbackVendor[];
        formTicket?: string;
        formChallenge?: string;
        formIssuedAt?: number;
        bindPending?: boolean;
      };
      if (payload.publicFeedbackOpen === false) {
        setClosed(true);
        setVendors([]);
        setFormTicket("");
        setFormIssuedAt(0);
        return null;
      }
      setClosed(false);
      const nextVendors = payload.vendors ?? [];
      const ticket = String(
        payload.formTicket || payload.formChallenge || "",
      ).trim();
      const issuedAt = Number(payload.formIssuedAt || 0);
      setVendors(nextVendors);
      setVendorDrafts((prev) => {
        const next: Record<string, VendorDraft> = {};
        for (const vendor of nextVendors) {
          next[String(vendor.id)] = prev[String(vendor.id)] ?? emptyVendorDraft();
        }
        return next;
      });
      if (ticket && issuedAt > 0) {
        setFormTicket(ticket);
        setFormIssuedAt(issuedAt);
        return { vendors: nextVendors, formTicket: ticket, formIssuedAt: issuedAt };
      }
      // First response only sets the binder cookie — fetch again for a ticket.
      if (retry && (payload.bindPending || !ticket)) {
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        return loadForm(false);
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadForm();
    const intervalId = window.setInterval(() => {
      void loadForm();
    }, 10 * 60 * 1000);
    function onVisible() {
      if (document.visibilityState === "visible") void loadForm();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const submitBlockers = useMemo(() => {
    const reasons: string[] = [];
    if (overallRating === "") {
      reasons.push("Choose an overall event rating (1–5).");
    }
    if (committeeRating === "") {
      reasons.push(
        "Choose an Organizing and coordinating an event as a social committee rating (1–5).",
      );
    }
    if (movieRating === "") {
      reasons.push(
        "Choose an outdoor movie rating (1–5) or Didn’t visit / N/A.",
      );
    }
    for (const vendor of vendors) {
      if ((vendorDrafts[String(vendor.id)]?.rating ?? "") === "") {
        reasons.push(`Rate ${vendor.name} (1–5 or Didn’t visit / N/A).`);
      }
    }
    if (!formTicket || !formIssuedAt) {
      reasons.push(
        "Form is still loading — wait a moment, or refresh if this stays.",
      );
    }
    return reasons;
  }, [
    overallRating,
    committeeRating,
    movieRating,
    vendors,
    vendorDrafts,
    formTicket,
    formIssuedAt,
  ]);

  function updateVendor(
    vendorId: number,
    key: keyof VendorDraft,
    value: string,
  ) {
    setVendorDrafts((prev) => ({
      ...prev,
      [String(vendorId)]: {
        ...(prev[String(vendorId)] ?? emptyVendorDraft()),
        [key]: value,
      },
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (submitBlockers.length > 0) {
      setError(submitBlockers[0] ?? "Please finish the required ratings.");
      return;
    }

    setSubmitting(true);
    try {
      let ticket = formTicket;
      let issuedAt = formIssuedAt;
      const ticketAgeMs = Date.now() - issuedAt;
      if (!ticket || !issuedAt || ticketAgeMs > 20 * 60 * 1000) {
        const renewed = await loadForm();
        if (!renewed) {
          setError(
            "Please wait a moment for the form to finish loading, then try again.",
          );
          return;
        }
        ticket = renewed.formTicket;
        issuedAt = renewed.formIssuedAt;
        await new Promise((resolve) => window.setTimeout(resolve, 2600));
      }

      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overallRating: Number(overallRating),
          committeeRating: Number(committeeRating),
          committeeComment,
          movieRating:
            movieRating === RATING_NA_VALUE ? RATING_NA_VALUE : Number(movieRating),
          movieComment,
          generalComments,
          futureEventIdeas,
          website,
          formTicket: ticket,
          formIssuedAt: issuedAt,
          vendors: vendors.map((vendor) => {
            const draftRating = vendorDrafts[String(vendor.id)]?.rating || "";
            return {
              vendorId: vendor.id,
              rating:
                draftRating === RATING_NA_VALUE
                  ? RATING_NA_VALUE
                  : Number(draftRating),
              comment: vendorDrafts[String(vendor.id)]?.comment || "",
            };
          }),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error || "Something went wrong. Please try again.");
        await loadForm();
        return;
      }
      setDone(true);
      setOverallRating("");
      setCommitteeRating("");
      setCommitteeComment("");
      setMovieRating("");
      setMovieComment("");
      setGeneralComments("");
      setFutureEventIdeas("");
      setWebsite("");
      setFormTicket("");
      setFormIssuedAt(0);
      setVendorDrafts({});
      await loadForm();
    } catch {
      setError("Network error. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="confirm-panel reveal" role="status">
        <p className="confirm-kicker">Thank you</p>
        <h3>We got your feedback</h3>
        <p>
          Thanks for helping Spiritas Ranch and our Winter Holiday Night vendors
          keep getting better. Your response is anonymous.
        </p>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => setDone(false)}
        >
          Share more feedback
        </button>
      </div>
    );
  }

  if (closed) {
    return (
      <div className="closed-panel" role="status">
        <p className="closed-kicker">Feedback offline</p>
        <p>
          Online feedback is closed right now. Refresh later, or email{" "}
          <a href="mailto:spiritasranch.socialcommittee@gmail.com">
            spiritasranch.socialcommittee@gmail.com
          </a>{" "}
          with questions.
        </p>
      </div>
    );
  }

  return (
    <form className="rsvp-form feedback-form reveal" onSubmit={onSubmit}>
      <p className="hint">
        Anonymous feedback for neighbors, vendors, and organizing and
        coordinating an event as a social committee. Ratings are whole numbers
        from 1 (needs work) to 5 (loved it). For the outdoor movie and vendors,
        choose Didn’t visit / N/A if you skipped that part.
      </p>

      {loading ? <p className="hint">Loading vendors…</p> : null}
      {!loading && vendors.length === 0 ? (
        <p className="form-error" role="alert">
          Vendors are not set up yet. Organizers can add them from admin.
        </p>
      ) : null}

      <fieldset className="feedback-block">
        <legend>
          Overall event{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <div className="rating-row" role="radiogroup" aria-label="Overall event rating">
          {RATING_OPTIONS.map((value) => (
            <label key={`overall-${value}`} className="rating-choice">
              <input
                type="radio"
                name="overallRating"
                value={value}
                checked={overallRating === String(value)}
                onChange={() => setOverallRating(String(value))}
              />
              <span>{value}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="feedback-block">
        <legend>
          Organizing and coordinating an event as a social committee{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <div
          className="rating-row"
          role="radiogroup"
          aria-label="Organizing and coordinating an event as a social committee rating"
        >
          {RATING_OPTIONS.map((value) => (
            <label key={`committee-${value}`} className="rating-choice">
              <input
                type="radio"
                name="committeeRating"
                value={value}
                checked={committeeRating === String(value)}
                onChange={() => setCommitteeRating(String(value))}
              />
              <span>{value}</span>
            </label>
          ))}
        </div>
        <div className="field">
          <label htmlFor="committeeComment">
            Organizing comment (optional)
          </label>
          <textarea
            id="committeeComment"
            rows={3}
            maxLength={1000}
            value={committeeComment}
            onChange={(e) => setCommitteeComment(e.target.value)}
            placeholder="What went well? What could improve?"
          />
        </div>
      </fieldset>

      <fieldset className="feedback-block">
        <legend>
          Outdoor movie · The Polar Express{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <div
          className="rating-row"
          role="radiogroup"
          aria-label="Outdoor movie rating"
        >
          {RATING_OPTIONS.map((value) => (
            <label key={`movie-${value}`} className="rating-choice">
              <input
                type="radio"
                name="movieRating"
                value={value}
                checked={movieRating === String(value)}
                onChange={() => setMovieRating(String(value))}
              />
              <span>{value}</span>
            </label>
          ))}
          <label className="rating-choice rating-choice-na">
            <input
              type="radio"
              name="movieRating"
              value={RATING_NA_VALUE}
              checked={movieRating === RATING_NA_VALUE}
              onChange={() => setMovieRating(RATING_NA_VALUE)}
            />
            <span>Didn’t visit / N/A</span>
          </label>
        </div>
        <div className="field">
          <label htmlFor="movieComment">Movie comment (optional)</label>
          <textarea
            id="movieComment"
            rows={3}
            maxLength={1000}
            value={movieComment}
            onChange={(e) => setMovieComment(e.target.value)}
            placeholder="Sound, seating, atmosphere, or anything about the movie"
          />
        </div>
      </fieldset>

      <fieldset className="feedback-block">
        <legend>
          Vendors{" "}
          <span className="req" aria-hidden="true">
            *
          </span>
        </legend>
        <p className="hint">
          Rate each vendor, or choose Didn’t visit / N/A. Comments are optional.
        </p>
        <div className="vendor-feedback-list">
          {vendors.map((vendor) => {
            const draft = vendorDrafts[String(vendor.id)] ?? emptyVendorDraft();
            return (
              <div key={vendor.id} className="vendor-feedback-card">
                <h3>{vendor.name}</h3>
                <div
                  className="rating-row"
                  role="radiogroup"
                  aria-label={`${vendor.name} rating`}
                >
                  {RATING_OPTIONS.map((value) => (
                    <label
                      key={`${vendor.id}-${value}`}
                      className="rating-choice"
                    >
                      <input
                        type="radio"
                        name={`vendor-${vendor.id}`}
                        value={value}
                        checked={draft.rating === String(value)}
                        onChange={() =>
                          updateVendor(vendor.id, "rating", String(value))
                        }
                      />
                      <span>{value}</span>
                    </label>
                  ))}
                  <label className="rating-choice rating-choice-na">
                    <input
                      type="radio"
                      name={`vendor-${vendor.id}`}
                      value={RATING_NA_VALUE}
                      checked={draft.rating === RATING_NA_VALUE}
                      onChange={() =>
                        updateVendor(vendor.id, "rating", RATING_NA_VALUE)
                      }
                    />
                    <span>Didn’t visit / N/A</span>
                  </label>
                </div>
                <div className="field">
                  <label htmlFor={`vendor-comment-${vendor.id}`}>
                    Comment (optional)
                  </label>
                  <textarea
                    id={`vendor-comment-${vendor.id}`}
                    rows={2}
                    maxLength={1000}
                    value={draft.comment}
                    onChange={(e) =>
                      updateVendor(vendor.id, "comment", e.target.value)
                    }
                    placeholder="Optional note about food, service, or wait time"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="generalComments">General comments</label>
        <textarea
          id="generalComments"
          rows={4}
          maxLength={1000}
          value={generalComments}
          onChange={(e) => setGeneralComments(e.target.value)}
          placeholder="Anything else about the evening?"
        />
      </div>

      <div className="field">
        <label htmlFor="futureEventIdeas">
          What types of events would you like to see in the future? (optional)
        </label>
        <textarea
          id="futureEventIdeas"
          rows={4}
          maxLength={1000}
          value={futureEventIdeas}
          onChange={(e) => setFutureEventIdeas(e.target.value)}
          placeholder="Movie nights, potlucks, kids activities, holiday markets…"
        />
      </div>

      <div className="hp" aria-hidden="true">
        <label htmlFor="feedbackWebsite">Website</label>
        <input
          id="feedbackWebsite"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {submitBlockers.length > 0 && !submitting ? (
        <div className="submit-blockers" role="status" aria-live="polite">
          <p className="hint">Send feedback stays off until you finish:</p>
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
        disabled={submitting || submitBlockers.length > 0}
        aria-disabled={submitting || submitBlockers.length > 0}
      >
        {submitting ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
