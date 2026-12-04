import { NextResponse } from "next/server";
import { getInventorySnapshot } from "@/lib/inventory";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getInventorySnapshot();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
