import { NextResponse } from "next/server";
import { issueFormChallenge } from "@/lib/form-challenge";
import { getInventorySnapshot } from "@/lib/inventory";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getInventorySnapshot();
  const challenge = await issueFormChallenge();
  return NextResponse.json(
    { ...snapshot, ...challenge },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
