import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { NextResponse } from "next/server";
import { MODE_PROMPT, MODE_SCHEMA, SYSTEM_INSTRUCTION } from "@/lib/server/modes";
import { normalizeResult } from "@/lib/server/normalize";
import { isMode, type GenerateError, type ImagePayload, type Mode } from "@/lib/types";

// This file only ever runs on the server (Node.js runtime, the default), and
// GEMINI_API_KEY has no NEXT_PUBLIC_ prefix, so the key never reaches the browser.
// POST handlers are never cached, so every request is a fresh Gemini call.
export const maxDuration = 60;

const DEFAULT_MODEL = "gemini-3.5-flash";
const MAX_IMAGES = 3;
/** ~4.5 MB of binary per image. Compressed photos are normally a few hundred KB at most. */
const MAX_BASE64_CHARS = 6_000_000;
const REQUEST_TIMEOUT_MS = 55_000;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const RATE_LIMIT_MESSAGE = "High traffic right now—wait 10 seconds and tap Generate again.";

function fail(error: string, status: number) {
  return NextResponse.json<GenerateError>({ error }, { status });
}

/* ---------- Request validation ---------- */

type Parsed =
  | { ok: true; mode: Mode; images: ImagePayload[] }
  | { ok: false; error: string };

function parseBody(body: unknown): Parsed {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Send a JSON body with images and a mode." };
  }
  const { images, mode } = body as { images?: unknown; mode?: unknown };

  if (!isMode(mode)) {
    return { ok: false, error: "Pick a study mode and try again." };
  }
  if (!Array.isArray(images) || images.length === 0) {
    return { ok: false, error: "Add at least one photo of your notes." };
  }
  if (images.length > MAX_IMAGES) {
    return { ok: false, error: `Add up to ${MAX_IMAGES} photos at a time.` };
  }

  const cleaned: ImagePayload[] = [];
  for (const image of images) {
    if (!image || typeof image !== "object") {
      return { ok: false, error: "One of the photos didn't upload correctly. Add it again." };
    }
    const { base64, mimeType } = image as { base64?: unknown; mimeType?: unknown };
    if (typeof base64 !== "string" || typeof mimeType !== "string") {
      return { ok: false, error: "One of the photos didn't upload correctly. Add it again." };
    }

    const type = mimeType.toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(type)) {
      return { ok: false, error: "Photos need to be JPG, PNG, WebP, or HEIC." };
    }

    // Accept a full data URL as well as raw base64.
    const data = base64.startsWith("data:") ? base64.slice(base64.indexOf(",") + 1) : base64;
    if (data.length === 0) {
      return { ok: false, error: "One of the photos is empty. Add it again." };
    }
    if (data.length > MAX_BASE64_CHARS) {
      return { ok: false, error: "One of the photos is too large. Retake it or use a screenshot." };
    }
    cleaned.push({ base64: data, mimeType: type });
  }

  return { ok: true, mode, images: cleaned };
}

/* ---------- Gemini ---------- */

function statusOf(err: unknown): number | undefined {
  if (err instanceof ApiError) return err.status;
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as { status: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

function isRateLimit(err: unknown): boolean {
  if (statusOf(err) === 429) return true;
  const message = err instanceof Error ? err.message : "";
  return /RESOURCE_EXHAUSTED|\b429\b|quota exceeded|rate limit/i.test(message);
}

/** A bad key comes back from Gemini as 400 "API key not valid", not as 401. */
function isKeyError(err: unknown): boolean {
  const status = statusOf(err);
  if (status === 401 || status === 403) return true;
  const message = err instanceof Error ? err.message : "";
  return /API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(message);
}

function isAbort(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
}

/** Primary model first, then the optional fallback. */
function modelChain(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim();
  return fallback && fallback !== primary ? [primary, fallback] : [primary];
}

async function callGemini(
  ai: GoogleGenAI,
  model: string,
  mode: Mode,
  images: ImagePayload[],
  signal: AbortSignal,
): Promise<string> {
  const parts: Part[] = [
    ...images.map<Part>((image) => ({
      inlineData: { data: image.base64, mimeType: image.mimeType },
    })),
    { text: MODE_PROMPT[mode] },
  ];

  // Gemini 3 models think before answering. "Low" keeps latency down, which
  // matters more here than squeezing out extra reasoning depth.
  const useLowThinking = /^gemini-3/i.test(model);

  const run = (withThinking: boolean) =>
    ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: MODE_SCHEMA[mode],
        abortSignal: signal,
        httpOptions: { timeout: REQUEST_TIMEOUT_MS },
        ...(withThinking
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });

  try {
    const response = await run(useLowThinking);
    return response.text ?? "";
  } catch (err) {
    // If a model rejects the thinking setting, retry once with its defaults.
    if (useLowThinking && statusOf(err) === 400 && !isKeyError(err)) {
      const response = await run(false);
      return response.text ?? "";
    }
    throw err;
  }
}

/* ---------- Route ---------- */

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fail(
      "The server is missing GEMINI_API_KEY. Add it to .env.local and restart the dev server.",
      500,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("The upload didn't come through. Check your connection and try again.", 400);
  }

  const parsed = parseBody(body);
  if (!parsed.ok) return fail(parsed.error, 400);
  const { mode, images } = parsed;

  const ai = new GoogleGenAI({ apiKey });
  const models = modelChain();

  let rawText = "";
  let lastError: unknown;

  for (let i = 0; i < models.length; i++) {
    try {
      rawText = await callGemini(ai, models[i], mode, images, request.signal);
      lastError = undefined;
      break;
    } catch (err) {
      lastError = err;
      if (isRateLimit(err)) {
        return fail(RATE_LIMIT_MESSAGE, 429);
      }
      // Only move on to the fallback when the model itself is the problem
      // (unknown model, overloaded, or a server error).
      const status = statusOf(err);
      const modelUnavailable = status === 404 || (status !== undefined && status >= 500);
      if (!modelUnavailable || i === models.length - 1) break;
    }
  }

  if (lastError !== undefined) {
    const status = statusOf(lastError);
    console.error("[api/generate] Gemini request failed:", lastError);

    if (isAbort(lastError)) {
      return fail("That took too long. Check your connection and tap Generate again.", 504);
    }
    if (isKeyError(lastError)) {
      return fail(
        "Gemini rejected the API key. Check GEMINI_API_KEY in .env.local and restart the dev server.",
        500,
      );
    }
    if (status === 404) {
      return fail(
        `Gemini doesn't recognize the model "${models[models.length - 1]}". Set GEMINI_MODEL in .env.local to a model your key can use.`,
        500,
      );
    }
    if (status === 400) {
      return fail(
        "Gemini couldn't process those photos. Retake them in good light and try again.",
        400,
      );
    }
    if (status !== undefined && status >= 500) {
      return fail("Gemini is having trouble right now. Wait a moment and tap Generate again.", 503);
    }
    return fail("Something went wrong while generating. Tap Generate to try again.", 500);
  }

  if (!rawText.trim()) {
    // No text usually means the response was blocked or the image was unreadable.
    return fail(
      "Couldn't read study material in those photos. Try a sharper, well-lit shot.",
      422,
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    console.error("[api/generate] Model returned invalid JSON:", rawText.slice(0, 300));
    return fail("The answer came back garbled. Tap Generate to try again.", 502);
  }

  const data = normalizeResult(mode, json);
  if (!data) {
    return fail(
      "Couldn't find study material in those photos. Make sure the page fills the frame and the text is readable.",
      422,
    );
  }

  return NextResponse.json({ mode, data });
}
