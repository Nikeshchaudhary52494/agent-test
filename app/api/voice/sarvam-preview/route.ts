import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const PREVIEWS_DIR = path.join(process.cwd(), "voice-previews-cache");

export async function GET(request: Request) {
  if (!SARVAM_API_KEY) {
    return NextResponse.json({ error: "SARVAM_API_KEY is not configured" }, { status: 500 });
  }

  // Ensure directory exists
  if (!fs.existsSync(PREVIEWS_DIR)) {
    fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
  }

  const { searchParams } = new URL(request.url);
  const voice = searchParams.get("voice");
  const model = searchParams.get("model") || "bulbul:v3";

  if (!voice) {
    return NextResponse.json({ error: "Voice name is required" }, { status: 400 });
  }

  const cachePath = path.join(PREVIEWS_DIR, `sarvam-${model.replace(/:/g, "-")}-${voice}.wav`);

  // 1. Check server-side cache
  if (fs.existsSync(cachePath)) {
    const stats = fs.statSync(cachePath);
    const cachedBuffer = fs.readFileSync(cachePath);
    return new NextResponse(new Uint8Array(cachedBuffer), {
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": stats.size.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  console.log(`[SARVAM CACHE MISS] Generating ${voice} (${model}) from Sarvam API...`);

  try {
    const response = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": SARVAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [`Namaste, main Sarvam AI ka ek voice agent hoon. My name is ${voice}. How can I help you today?`],
        target_language_code: "hi-IN",
        speaker: voice,
        model: model,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `Sarvam API error: ${response.status}`);
    }

    const data = await response.json();
    const base64Audio = data.audios?.[0];

    if (!base64Audio) {
      throw new Error("No audio data returned from Sarvam API");
    }

    const audioBuffer = Buffer.from(base64Audio, "base64");

    // Save to disk
    fs.writeFileSync(cachePath, audioBuffer);

    return new NextResponse(new Uint8Array(audioBuffer), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error: any) {
    console.error("Sarvam Preview Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
