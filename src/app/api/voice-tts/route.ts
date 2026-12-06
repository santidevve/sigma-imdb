import { NextRequest, NextResponse } from "next/server";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import type { LanguageCode } from "@/lib/types";

export const runtime = "nodejs";

type VoiceStyle = "female" | "male";

interface CachedClip {
  bytes: Uint8Array;
  provider: string;
}

const MAX_PAYLOAD_BYTES = 4096;
const MAX_TEXT_CHARS = 600;
const MAX_CACHE_ENTRIES = 40;

const audioCache = new Map<string, CachedClip>();

function setCache(key: string, value: CachedClip) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, value);
}

function sanitizeTtsText(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/[*_`#>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

async function streamToBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function synthesizeElevenLabs(
  text: string,
  lang: LanguageCode,
  voiceStyle: VoiceStyle
): Promise<Uint8Array | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return null;

  // Guaranteed premade voices compatible with all ElevenLabs plans:
  // Sarah (EXAVITQu4vr4xnSDxMaL) & George (JBFqnCBsd6RMkjVDRZzb)
  const voiceId =
    voiceStyle === "male"
      ? process.env.ELEVENLABS_VOICE_MALE?.trim() || "JBFqnCBsd6RMkjVDRZzb"
      : process.env.ELEVENLABS_VOICE_FEMALE?.trim() || "EXAVITQu4vr4xnSDxMaL";

  const client = new ElevenLabsClient({ apiKey });
  const preferredModels = [
    process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_v4",
    "eleven_flash_v2_5",
  ];

  for (const modelId of preferredModels) {
    try {
      const audioStream = await client.textToSpeech.convert(voiceId, {
        text,
        modelId,
        languageCode: lang,
        outputFormat: "mp3_44100_128",
        voiceSettings: {
          stability: 0.5,
          similarityBoost: 0.75,
        },
      });
      const bytes = await streamToBytes(audioStream);
      if (bytes.byteLength >= 512) return bytes;
    } catch {
      // Try next model in fallback chain
    }
  }

  return null;
}

async function synthesizeOpenAi(
  text: string,
  voiceStyle: VoiceStyle
): Promise<Uint8Array | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice: voiceStyle === "male" ? "onyx" : "coral",
        input: text,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 512) return null;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function synthesizeEdgeNeural(
  text: string,
  lang: LanguageCode,
  voiceStyle: VoiceStyle
): Promise<Uint8Array | null> {
  const voiceName =
    lang === "es"
      ? voiceStyle === "male"
        ? "es-MX-JorgeNeural"
        : "es-MX-DaliaNeural"
      : voiceStyle === "male"
        ? "en-US-AndrewMultilingualNeural"
        : "en-US-AvaMultilingualNeural";

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("EDGE_TTS_TIMEOUT")), 8000);
      audioStream.on("data", (chunk: Buffer | Uint8Array) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on("end", () => {
        clearTimeout(timer);
        resolve();
      });
      audioStream.on("error", (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    const combined = Buffer.concat(chunks);
    if (combined.byteLength < 512) return null;
    return new Uint8Array(combined);
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let body: { text?: unknown; lang?: unknown; voiceStyle?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw.length > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }
    body = raw ? (JSON.parse(raw) as typeof body) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? sanitizeTtsText(body.text) : "";
  if (text.length < 2) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const lang: LanguageCode = body.lang === "en" ? "en" : "es";
  const voiceStyle: VoiceStyle = body.voiceStyle === "male" ? "male" : "female";
  const cacheKey = `${lang}:${voiceStyle}:${text}`;

  const cached = audioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached.bytes), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "X-TTS-Provider": cached.provider,
        "X-TTS-Cache": "HIT",
      },
    });
  }

  let bytes = await synthesizeElevenLabs(text, lang, voiceStyle);
  let provider = "elevenlabs";

  if (!bytes) {
    bytes = await synthesizeOpenAi(text, voiceStyle);
    provider = "openai";
  }

  if (!bytes) {
    bytes = await synthesizeEdgeNeural(text, lang, voiceStyle);
    provider = "edge-neural";
  }

  if (!bytes) {
    return NextResponse.json({ error: "TTS unavailable" }, { status: 503 });
  }

  setCache(cacheKey, { bytes, provider });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "X-TTS-Provider": provider,
      "X-TTS-Cache": "MISS",
    },
  });
}
