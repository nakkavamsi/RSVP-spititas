export type FeedbackVendor = {
  id: number;
  name: string;
  sort_order: number;
  active: boolean;
  created_at?: string | Date;
};

export type VendorFeedbackInput = {
  vendorId: number;
  /** null means Didn’t visit / N/A */
  rating: number | null;
  comment: string;
};

export type FeedbackSubmission = {
  overallRating: number;
  committeeRating: number;
  committeeComment: string;
  /** null means Didn’t visit / N/A */
  movieRating: number | null;
  movieComment: string;
  generalComments: string;
  futureEventIdeas: string;
  vendors: VendorFeedbackInput[];
};

export type FeedbackRow = {
  id: number | string;
  overall_rating: number;
  committee_rating: number;
  committee_comment: string | null;
  movie_rating: number | null;
  movie_comment: string | null;
  general_comments: string | null;
  future_event_ideas: string | null;
  created_at: string | Date;
  vendors: Array<{
    vendor_id: number | null;
    vendor_name: string;
    rating: number | null;
    comment: string | null;
  }>;
};

export const RATING_NA_VALUE = "na";

function isNaRatingChoice(value: unknown): boolean {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");
  return (
    raw === "na" ||
    raw === "n/a" ||
    raw === "none" ||
    raw === "skip" ||
    raw === "didnt visit" ||
    raw === "didn't visit" ||
    raw === "did not visit"
  );
}

export type FeedbackSummary = {
  responseCount: number;
  overallAverage: number | null;
  committeeAverage: number | null;
  movieAverage: number | null;
  vendors: Array<{
    vendorId: number | null;
    vendorName: string;
    responseCount: number;
    averageRating: number | null;
  }>;
};

const MAX_COMMENT = 1000;

function asWholeRating(value: unknown): number | null {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

/** 1–5, or null for an explicit Didn’t visit / N/A choice. */
function asOptionalActivityRating(
  value: unknown,
): { ok: true; rating: number | null } | { ok: false } {
  if (isNaRatingChoice(value)) {
    return { ok: true, rating: null };
  }
  const rating = asWholeRating(value);
  if (rating === null) return { ok: false };
  return { ok: true, rating };
}

function asComment(value: unknown): string {
  return String(value ?? "").trim().slice(0, MAX_COMMENT);
}

export function formatRatingOrNa(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Didn't visit / N/A";
  return String(value);
}

export function normalizeFeedbackInput(body: Record<string, unknown>):
  | { ok: true; data: FeedbackSubmission }
  | { ok: false; error: string } {
  const overallRating = asWholeRating(body.overallRating);
  if (overallRating === null) {
    return {
      ok: false,
      error: "Please choose an overall event rating from 1 to 5.",
    };
  }

  const committeeRating = asWholeRating(body.committeeRating);
  if (committeeRating === null) {
    return {
      ok: false,
      error:
        "Please rate Organizing and coordinating an event as a social committee from 1 to 5.",
    };
  }

  const movieParsed = asOptionalActivityRating(body.movieRating);
  if (!movieParsed.ok) {
    return {
      ok: false,
      error:
        "Please rate the outdoor movie from 1 to 5, or choose Didn’t visit / N/A.",
    };
  }
  const movieRating = movieParsed.rating;

  const committeeComment = asComment(body.committeeComment);
  const movieComment = asComment(body.movieComment);
  const generalComments = asComment(body.generalComments);
  const futureEventIdeas = asComment(
    body.futureEventIdeas ?? body.future_event_ideas,
  );

  const vendorsRaw = body.vendors;
  if (!Array.isArray(vendorsRaw) || vendorsRaw.length === 0) {
    return {
      ok: false,
      error:
        "Please rate each vendor from 1 to 5, or choose Didn’t visit / N/A.",
    };
  }

  const vendors: VendorFeedbackInput[] = [];
  const seen = new Set<number>();
  for (const entry of vendorsRaw) {
    if (!entry || typeof entry !== "object") {
      return { ok: false, error: "Invalid vendor feedback." };
    }
    const row = entry as Record<string, unknown>;
    const vendorIdRaw = String(row.vendorId ?? "").trim();
    if (!/^\d+$/.test(vendorIdRaw)) {
      return { ok: false, error: "Invalid vendor selection." };
    }
    const vendorId = Number(vendorIdRaw);
    if (!Number.isInteger(vendorId) || vendorId < 1 || seen.has(vendorId)) {
      return { ok: false, error: "Invalid vendor selection." };
    }
    seen.add(vendorId);

    const ratingParsed = asOptionalActivityRating(row.rating);
    if (!ratingParsed.ok) {
      return {
        ok: false,
        error:
          "Please give each vendor a rating from 1 to 5, or Didn’t visit / N/A.",
      };
    }

    vendors.push({
      vendorId,
      rating: ratingParsed.rating,
      comment: asComment(row.comment),
    });
  }

  return {
    ok: true,
    data: {
      overallRating,
      committeeRating,
      committeeComment,
      movieRating,
      movieComment,
      generalComments,
      futureEventIdeas,
      vendors,
    },
  };
}

export function averageOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((total, value) => total + value, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

export function toFeedbackCsv(rows: FeedbackRow[]): string {
  const escape = (value: unknown) => {
    let text =
      value === null || value === undefined
        ? ""
        : value instanceof Date
          ? value.toISOString()
          : String(value);
    // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR).
    if (/^[\t\r =+\-@]/.test(text)) {
      text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const headers = [
    "id",
    "created_at",
    "overall_rating",
    "committee_rating",
    "committee_comment",
    "movie_rating",
    "movie_comment",
    "general_comments",
    "future_event_ideas",
    "vendor_name",
    "vendor_rating",
    "vendor_comment",
  ];
  const lines = [headers.join(",")];
  for (const row of rows) {
    const created =
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at);
    if (row.vendors.length === 0) {
      lines.push(
        [
          row.id,
          created,
          row.overall_rating,
          row.committee_rating,
          row.committee_comment ?? "",
          row.movie_rating ?? "N/A",
          row.movie_comment ?? "",
          row.general_comments ?? "",
          row.future_event_ideas ?? "",
          "",
          "",
          "",
        ]
          .map(escape)
          .join(","),
      );
      continue;
    }
    for (const vendor of row.vendors) {
      lines.push(
        [
          row.id,
          created,
          row.overall_rating,
          row.committee_rating,
          row.committee_comment ?? "",
          row.movie_rating ?? "N/A",
          row.movie_comment ?? "",
          row.general_comments ?? "",
          row.future_event_ideas ?? "",
          vendor.vendor_name,
          vendor.rating ?? "N/A",
          vendor.comment ?? "",
        ]
          .map(escape)
          .join(","),
      );
    }
  }
  return `${lines.join("\n")}\n`;
}
