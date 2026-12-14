import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import {
  createVendor,
  listAllVendors,
  renameVendor,
  setVendorActive,
} from "@/lib/feedback-store";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const vendors = await listAllVendors();
  return NextResponse.json({ vendors });
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body as {
    name?: unknown;
    id?: unknown;
    action?: unknown;
    active?: unknown;
  };
  const action = String(record.action ?? "create").trim().toLowerCase();

  try {
    if (action === "create") {
      const vendor = await createVendor(String(record.name ?? ""));
      return NextResponse.json({ ok: true, vendor });
    }

    const id = Number(record.id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid vendor id." }, { status: 400 });
    }

    if (action === "rename") {
      const vendor = await renameVendor(id, String(record.name ?? ""));
      return NextResponse.json({ ok: true, vendor });
    }

    if (action === "deactivate" || action === "activate") {
      const vendor = await setVendorActive(id, action === "activate");
      return NextResponse.json({ ok: true, vendor });
    }

    if (action === "set-active") {
      const vendor = await setVendorActive(id, record.active !== false);
      return NextResponse.json({ ok: true, vendor });
    }

    return NextResponse.json({ error: "Unknown vendor action." }, { status: 400 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update vendors.";
    const status = /unique|duplicate/i.test(message) ? 409 : 400;
    return NextResponse.json(
      {
        error: /unique|duplicate/i.test(message)
          ? "A vendor with that name already exists."
          : message,
      },
      { status },
    );
  }
}
