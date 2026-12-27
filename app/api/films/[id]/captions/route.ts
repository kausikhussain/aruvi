import { NextResponse } from "next/server";
import { FILM_REELS } from "@/content/films";

function formatVttTimestamp(totalSeconds: number): string {
  const safe = Math.max(1, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60)
    .toString()
    .padStart(2, "0");
  const secs = (safe % 60).toString().padStart(2, "0");
  return `00:${mins}:${secs}.000`;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const reel = FILM_REELS.find((item) => item.id === id);
  if (!reel) {
    return new NextResponse("Not found", { status: 404 });
  }

  const endTimestamp = formatVttTimestamp(Math.max(reel.durationSeconds, 12));
  const vtt = [
    "WEBVTT",
    "",
    "00:00:00.000 --> 00:00:04.000",
    `${reel.title} — ${reel.fabricLabel}`,
    "",
    `00:00:04.000 --> ${endTimestamp}`,
    reel.caption,
    "",
  ].join("\n");

  return new NextResponse(vtt, {
    status: 200,
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
