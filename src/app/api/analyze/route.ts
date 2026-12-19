import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { analyzeStrategy, analyzeThumbnail } from "@/lib/gemini";
import {
  saveReport,
  getAnalysisBundle,
  storeThumbnailAnalysis,
} from "@/lib/db";
import { optionalEnv } from "@/lib/env";
import { calculateKpis, normalizeHandle } from "@/lib/metrics";
import { ChannelNotFoundError, fetchChannelAnalysis } from "@/lib/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (
      typeof body?.handle !== "string" ||
      !/^@?[^\s@/?#]{1,100}$/u.test(body.handle.trim())
    ) {
      return NextResponse.json(
        { error: "Enter a YouTube @handle, for example @MrBeast." },
        { status: 400 },
      );
    }
    const handle = normalizeHandle(body.handle || "");
    const includeThumbnails = body.includeThumbnails === true;
    const maxResults = Math.max(
      1,
      Math.min(
        24,
        parseInt(
          body.maxResults || optionalEnv("DEFAULT_VIDEO_LIMIT", "12"),
          10,
        ) || 12,
      ),
    );

    const { channel, videos } = await fetchChannelAnalysis(handle, maxResults);
    if (!videos.length)
      return NextResponse.json(
        { error: "This channel has no public uploads to analyze." },
        { status: 422 },
      );
    const analysis = await analyzeStrategy(channel, videos);
    const { competitor, posts, insight } = await saveReport(
      channel,
      videos,
      analysis,
    );

    const thumbnailRows = [];
    if (includeThumbnails) {
      const rankedVideos = [...videos]
        .filter((video) => video.thumbnail_url)
        .sort((a, b) => b.views - a.views)
        .slice(0, 2);

      for (const video of rankedVideos) {
        try {
          const thumbnail = await analyzeThumbnail(video);
          const post = posts.find((item) => item.video_id === video.video_id);
          const row = await storeThumbnailAnalysis(
            competitor.id,
            post?.id || null,
            thumbnail,
          );
          thumbnailRows.push(row);
        } catch {
          // Thumbnail analysis should enrich the report, not block core strategy output.
        }
      }
    }

    const stored = await getAnalysisBundle(channel.handle);
    return NextResponse.json({
      handle: channel.handle,
      channel: competitor,
      videos: posts,
      insight,
      thumbnails: stored?.thumbnails || thumbnailRows,
      chats: stored?.chats || [],
      kpis: calculateKpis(
        videos,
        1,
        stored?.thumbnails.length ?? thumbnailRows.length,
      ),
      storage: { status: "saved" },
    });
  } catch (error) {
    if (error instanceof ChannelNotFoundError)
      return NextResponse.json({ error: error.message }, { status: 404 });
    return apiError(error, "The channel analysis could not be completed.");
  }
}
