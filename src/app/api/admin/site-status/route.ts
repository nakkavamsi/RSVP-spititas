import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { getSiteStatus, setPublicSiteOpen } from "@/lib/site-settings";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const status = await getSiteStatus();
  return NextResponse.json(status);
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

  const open =
    body &&
    typeof body === "object" &&
    "publicSiteOpen" in body &&
    typeof (body as { publicSiteOpen: unknown }).publicSiteOpen === "boolean"
      ? (body as { publicSiteOpen: boolean }).publicSiteOpen
      : null;

  if (open === null) {
    return NextResponse.json(
      { error: "Send { publicSiteOpen: true | false }." },
      { status: 400 },
    );
  }

  const status = await setPublicSiteOpen(open);
  return NextResponse.json({
    ok: true,
    ...status,
  });
}
