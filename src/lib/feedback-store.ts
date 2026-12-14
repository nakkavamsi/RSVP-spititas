import { sql } from "@/lib/db";
import {
  averageOf,
  type FeedbackRow,
  type FeedbackSubmission,
  type FeedbackSummary,
  type FeedbackVendor,
} from "@/lib/feedback";

type VendorRow = {
  id: number | string;
  name: string;
  sort_order: number | string;
  active: boolean;
  created_at?: string | Date;
};

function mapVendor(row: VendorRow): FeedbackVendor {
  return {
    id: Number(row.id),
    name: row.name,
    sort_order: Number(row.sort_order),
    active: Boolean(row.active),
    created_at: row.created_at,
  };
}

export async function listActiveVendors(): Promise<FeedbackVendor[]> {
  const rows = await sql<VendorRow>(
    `select id, name, sort_order, active, created_at
     from feedback_vendors
     where active = true
     order by sort_order asc, id asc`,
  );
  return rows.map(mapVendor);
}

export async function listAllVendors(): Promise<FeedbackVendor[]> {
  const rows = await sql<VendorRow>(
    `select id, name, sort_order, active, created_at
     from feedback_vendors
     order by sort_order asc, id asc`,
  );
  return rows.map(mapVendor);
}

export async function createVendor(name: string): Promise<FeedbackVendor> {
  const trimmed = name.trim().slice(0, 120);
  if (trimmed.length < 2) {
    throw new Error("Vendor name must be at least 2 characters.");
  }
  const maxRows = await sql<{ max_sort: number | string | null }>(
    `select coalesce(max(sort_order), 0)::int as max_sort from feedback_vendors`,
  );
  const nextSort = Number(maxRows[0]?.max_sort || 0) + 10;
  const rows = await sql<VendorRow>(
    `insert into feedback_vendors (name, sort_order, active)
     values ($1, $2, true)
     returning id, name, sort_order, active, created_at`,
    [trimmed, nextSort],
  );
  return mapVendor(rows[0]);
}

export async function renameVendor(
  id: number,
  name: string,
): Promise<FeedbackVendor> {
  const trimmed = name.trim().slice(0, 120);
  if (trimmed.length < 2) {
    throw new Error("Vendor name must be at least 2 characters.");
  }
  const rows = await sql<VendorRow>(
    `update feedback_vendors
     set name = $2
     where id = $1
     returning id, name, sort_order, active, created_at`,
    [id, trimmed],
  );
  if (!rows[0]) throw new Error("Vendor not found.");
  return mapVendor(rows[0]);
}

export async function setVendorActive(
  id: number,
  active: boolean,
): Promise<FeedbackVendor> {
  const rows = await sql<VendorRow>(
    `update feedback_vendors
     set active = $2
     where id = $1
     returning id, name, sort_order, active, created_at`,
    [id, active],
  );
  if (!rows[0]) throw new Error("Vendor not found.");
  return mapVendor(rows[0]);
}

export async function saveFeedback(
  data: FeedbackSubmission,
): Promise<{ id: number }> {
  const active = await listActiveVendors();
  if (active.length === 0) {
    throw new Error("Feedback vendors are not configured yet.");
  }
  if (data.vendors.length !== active.length) {
    throw new Error("Please rate every vendor on the list.");
  }

  const byId = new Map(active.map((vendor) => [vendor.id, vendor]));
  for (const entry of data.vendors) {
    if (!byId.has(entry.vendorId)) {
      throw new Error("One of the vendors is no longer available. Refresh and try again.");
    }
  }

  const inserted = await sql<{ id: number | string }>(
    `insert into event_feedback (
       overall_rating, committee_rating, committee_comment,
       movie_rating, movie_comment, general_comments, future_event_ideas
     ) values ($1, $2, $3, $4, $5, $6, $7)
     returning id`,
    [
      data.overallRating,
      data.committeeRating,
      data.committeeComment || null,
      data.movieRating,
      data.movieComment || null,
      data.generalComments || null,
      data.futureEventIdeas || null,
    ],
  );
  const feedbackId = Number(inserted[0]?.id);
  if (!Number.isInteger(feedbackId) || feedbackId < 1) {
    throw new Error("Could not save feedback.");
  }

  for (const entry of data.vendors) {
    const vendor = byId.get(entry.vendorId)!;
    await sql(
      `insert into event_feedback_vendors (
         feedback_id, vendor_id, vendor_name, rating, comment
       ) values ($1, $2, $3, $4, $5)`,
      [
        feedbackId,
        vendor.id,
        vendor.name,
        entry.rating,
        entry.comment || null,
      ],
    );
  }

  return { id: feedbackId };
}

type FeedbackHeadRow = {
  id: number | string;
  overall_rating: number | string;
  committee_rating: number | string;
  committee_comment: string | null;
  movie_rating: number | string | null;
  movie_comment: string | null;
  general_comments: string | null;
  future_event_ideas: string | null;
  created_at: string | Date;
};

type FeedbackVendorRow = {
  feedback_id: number | string;
  vendor_id: number | string | null;
  vendor_name: string;
  rating: number | string | null;
  comment: string | null;
};

export async function listFeedbackRows(): Promise<FeedbackRow[]> {
  const heads = await sql<FeedbackHeadRow>(
    `select id, overall_rating, committee_rating, committee_comment,
            movie_rating, movie_comment, general_comments,
            future_event_ideas, created_at
     from event_feedback
     order by created_at desc`,
  );
  if (heads.length === 0) return [];

  const vendorRows = await sql<FeedbackVendorRow>(
    `select feedback_id, vendor_id, vendor_name, rating, comment
     from event_feedback_vendors
     order by id asc`,
  );
  const byFeedback = new Map<string, FeedbackRow["vendors"]>();
  for (const row of vendorRows) {
    const key = String(row.feedback_id);
    const list = byFeedback.get(key) ?? [];
    list.push({
      vendor_id: row.vendor_id === null ? null : Number(row.vendor_id),
      vendor_name: row.vendor_name,
      rating:
        row.rating === null || row.rating === undefined
          ? null
          : Number(row.rating),
      comment: row.comment,
    });
    byFeedback.set(key, list);
  }

  return heads.map((row) => ({
    id: row.id,
    overall_rating: Number(row.overall_rating),
    committee_rating: Number(row.committee_rating),
    committee_comment: row.committee_comment,
    movie_rating:
      row.movie_rating === null || row.movie_rating === undefined
        ? null
        : Number(row.movie_rating),
    movie_comment: row.movie_comment,
    general_comments: row.general_comments,
    future_event_ideas: row.future_event_ideas,
    created_at: row.created_at,
    vendors: byFeedback.get(String(row.id)) ?? [],
  }));
}

export async function summarizeFeedback(
  rows: FeedbackRow[],
): Promise<FeedbackSummary> {
  const overallAverage = averageOf(rows.map((row) => row.overall_rating));
  const committeeAverage = averageOf(rows.map((row) => row.committee_rating));
  const movieAverage = averageOf(
    rows
      .map((row) => row.movie_rating)
      .filter((value): value is number => Number.isFinite(value)),
  );

  const vendorBuckets = new Map<
    string,
    { vendorId: number | null; vendorName: string; ratings: number[] }
  >();
  for (const row of rows) {
    for (const vendor of row.vendors) {
      const key = `${vendor.vendor_id ?? "x"}:${vendor.vendor_name}`;
      const bucket = vendorBuckets.get(key) ?? {
        vendorId: vendor.vendor_id,
        vendorName: vendor.vendor_name,
        ratings: [],
      };
      if (vendor.rating !== null && Number.isFinite(vendor.rating)) {
        bucket.ratings.push(vendor.rating);
      }
      vendorBuckets.set(key, bucket);
    }
  }

  const vendors = [...vendorBuckets.values()]
    .map((bucket) => ({
      vendorId: bucket.vendorId,
      vendorName: bucket.vendorName,
      responseCount: bucket.ratings.length,
      averageRating: averageOf(bucket.ratings),
    }))
    .sort((a, b) => a.vendorName.localeCompare(b.vendorName));

  return {
    responseCount: rows.length,
    overallAverage,
    committeeAverage,
    movieAverage,
    vendors,
  };
}
