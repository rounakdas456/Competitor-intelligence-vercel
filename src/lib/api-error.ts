import { NextResponse } from "next/server";

// Never forward database driver or upstream response details to a public browser.
export function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : "";
  if (
    /^(YouTube API request failed with status \d+|YouTube is temporarily unavailable|Gemini could not complete|OpenAI could not complete|The AI request timed out|Incomplete AI report|Unable to fetch thumbnail image|Video has no thumbnail)/.test(
      message,
    )
  ) {
    return NextResponse.json({ error: message }, { status: 502 });
  }
  if (
    error instanceof Error &&
    ("code" in error || error.name === "PostgresError")
  ) {
    console.error(
      "Service request failed",
      error.name,
      "code" in error ? error.code : "",
    );
  }
  return NextResponse.json(
    { error: fallback + " Please try again shortly." },
    { status: 503 },
  );
}
