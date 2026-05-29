/**
 * GET /api/proxy/audio?url=<encoded-url>
 *
 * Proxies a remote audio file through the server, correctly forwarding
 * Range request headers so the browser can seek to arbitrary timestamps.
 *
 * Without this, recording servers that don't advertise Accept-Ranges
 * cause the browser scrubber to snap back to the current play position.
 *
 * Security:
 *  - Requires a valid user session.
 *  - Only proxies HTTPS URLs (blocks http://, file://, internal schemes).
 *  - Blocks requests to loopback / RFC-1918 private ranges via hostname check.
 */
import { NextRequest, NextResponse } from "next/server";
import { resolveUser } from "@/lib/supabase/api-auth";

const BLOCKED_HOSTS = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

export async function GET(req: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────
  const { user } = await resolveUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── Validate target URL ───────────────────────────────────
  const rawUrl = req.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url param" }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (target.protocol !== "https:") {
    return NextResponse.json({ error: "Only HTTPS URLs are allowed" }, { status: 400 });
  }

  if (BLOCKED_HOSTS.test(target.hostname)) {
    return NextResponse.json({ error: "URL not allowed" }, { status: 400 });
  }

  // ── Forward request with Range header ─────────────────────
  const upstreamHeaders: Record<string, string> = {};
  const range = req.headers.get("range");
  if (range) upstreamHeaders["Range"] = range;

  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      headers: upstreamHeaders,
      cache: "no-store",
    });
  } catch (err) {
    console.error("[proxy/audio] upstream fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch audio" }, { status: 502 });
  }

  // ── Build response headers ────────────────────────────────
  const resHeaders = new Headers();
  resHeaders.set(
    "Content-Type",
    upstream.headers.get("Content-Type") || "audio/mpeg"
  );
  resHeaders.set("Accept-Ranges", "bytes");
  resHeaders.set("Cache-Control", "private, max-age=3600");

  const contentLength = upstream.headers.get("Content-Length");
  if (contentLength) resHeaders.set("Content-Length", contentLength);

  const contentRange = upstream.headers.get("Content-Range");
  if (contentRange) resHeaders.set("Content-Range", contentRange);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: resHeaders,
  });
}
