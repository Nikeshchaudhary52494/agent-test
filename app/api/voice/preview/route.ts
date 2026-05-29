import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// Initialize Gemini with v1beta for TTS support
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-tts-preview" });

function addWavHeader(pcmBuffer: Buffer, sampleRate: number = 22050) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  // RIFF identifier
  header.write("RIFF", 0);
  // File length minus RIFF and Size identifiers
  header.writeUInt32LE(36 + dataSize, 4);
  // WAVE identifier
  header.write("WAVE", 8);
  // fmt. subchunk identifier
  header.write("fmt ", 12);
  // format chunk length
  header.writeUInt32LE(16, 16);
  // sample format (1 is PCM)
  header.writeUInt16LE(1, 20);
  // channel count
  header.writeUInt16LE(numChannels, 22);
  // sample rate
  header.writeUInt32LE(sampleRate, 24);
  // byte rate (sample rate * block align)
  header.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  // block align (channel count * bytes per sample)
  header.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  // bits per sample
  header.writeUInt16LE(bitsPerSample, 34);
  // data subchunk identifier
  header.write("data", 36);
  // data chunk length
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}



// Helper to ensure the directory exists (outside of public to avoid Next.js rebuilds)
const PREVIEWS_DIR = path.join(process.cwd(), "voice-previews-cache");

export async function GET(request: Request) {
  // Ensure directory exists at runtime
  if (!fs.existsSync(PREVIEWS_DIR)) {
    fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
  }
  const { searchParams } = new URL(request.url);
  const voice = searchParams.get("voice");

  if (!voice) {
    return NextResponse.json({ error: "Voice name is required" }, { status: 400 });
  }

  const cachePath = path.join(PREVIEWS_DIR, `${voice}.wav`);

  // 1. Check server-side cache
  if (fs.existsSync(cachePath)) {
    const stats = fs.statSync(cachePath);
    console.log(`[CACHE HIT] Serving ${voice} from disk (${stats.size} bytes)`);
    
    const cachedBuffer = fs.readFileSync(cachePath);
    return new NextResponse(new Uint8Array(cachedBuffer), {
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": stats.size.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  console.log(`[CACHE MISS] Generating ${voice} from Gemini API...`);

  try {
    const result = await model.generateContent({
      contents: [{ 
        role: 'user', 
        parts: [{ text: `Hello, I am your voice agent. I am the ${voice} voice. How can I help you today?` }] 
      }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice }
          }
        }
      } as any
    });

    const response = result.response as any;
    let audioData = response.audio;

    // Fallback if SDK doesn't populate response.audio directly
    if (!audioData || !audioData.data) {
      const candidate = response.candidates?.[0];
      const part = candidate?.content?.parts?.find((p: any) => p.inlineData || p.audio);
      if (part) {
        audioData = part.inlineData || part.audio;
      }
    }
    
    if (!audioData || !audioData.data) {
      console.error(`Gemini TTS failed for voice: ${voice}`, JSON.stringify(response, null, 2));
      return NextResponse.json({ error: "Failed to generate audio data" }, { status: 500 });
    }

    // Convert base64 to buffer
    const rawPcm = Buffer.from(audioData.data, "base64");
    
    // Detect sample rate from response if available
    const detectedSampleRate = audioData.sampleRate || audioData.sample_rate || 22050;
    
    // Detect if it already has a header
    const hasHeader = rawPcm.slice(0, 4).toString() === "RIFF";
    
    const audioBuffer = hasHeader ? rawPcm : addWavHeader(rawPcm, detectedSampleRate);

    // Save to disk for future requests
    fs.writeFileSync(cachePath, audioBuffer);
    console.log(`[CACHE SAVE] Saved ${voice} to ${cachePath}`);

    // Return the audio file directly using NextResponse for better compatibility
    return new NextResponse(new Uint8Array(audioBuffer), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error: any) {
    console.error("Gemini TTS Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" }, 
      { status: 500 }
    );
  }
}
