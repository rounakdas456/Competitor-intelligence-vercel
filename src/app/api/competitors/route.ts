import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { getCompetitors } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const competitors = await getCompetitors();
    return NextResponse.json({ competitors });
  } catch (error) {
    return apiError(error, "Saved channels are temporarily unavailable.");
  }
}

