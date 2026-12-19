import { NextResponse } from "next/server";
import { checkDatabase } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ready = await checkDatabase();
    return NextResponse.json({
      status: "online",
      database: ready ? "ready" : "unknown",
      product: "AI Competitor Intelligence",
      runtime: "vercel-nextjs"
    });
  } catch {
    return NextResponse.json(
      {
        status: "online",
        database: "degraded",
        product: "AI Competitor Intelligence",
        detail: "Database check failed. Please retry shortly."
      },
      { status: 200 }
    );
  }
}

