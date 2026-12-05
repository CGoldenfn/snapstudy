/**
 * On-device image compression.
 *
 * Every captured or uploaded photo is redrawn on a <canvas>, scaled down to a
 * maximum width of 1200px and re-encoded as JPEG at 0.82 quality before it
 * leaves the phone. A 12MP camera photo (3–6 MB) typically lands at a few
 * hundred KB or less, which keeps uploads quick on school Wi-Fi and keeps Gemini
 * image-token usage low.
 */

export const MAX_WIDTH = 1200;
export const JPEG_QUALITY = 0.82;

const THUMB_SIZE = 112;
const THUMB_QUALITY = 0.6;

export interface CompressedImage {
  /** Raw base64 (no `data:` prefix), ready for the API. */
  base64: string;
  mimeType: "image/jpeg";
  /** Same image as a data URL, for previews. */
  dataUrl: string;
  /** Small square-ish preview that is cheap to persist. */
  thumb: string;
  width: number;
  height: number;
}

type Drawable = ImageBitmap | HTMLImageElement;

async function decode(file: File): Promise<{ source: Drawable; release: () => void }> {
  // createImageBitmap decodes off the main thread and applies EXIF rotation.
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, release: () => bitmap.close() };
    } catch {
      // Fall through to <img> decoding (older Safari, unusual formats).
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode-failed"));
      el.src = url;
    });
    return { source: img, release: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function sizeOf(source: Drawable): { width: number; height: number } {
  if ("naturalWidth" in source) {
    return { width: source.naturalWidth, height: source.naturalHeight };
  }
  return { width: source.width, height: source.height };
}

function draw(source: Drawable, width: number, height: number, quality: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas-unavailable");

  // JPEG has no alpha channel: flatten transparent PNGs/screenshots onto white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  // Release the backing store right away; mobile Safari caps total canvas memory.
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}

export async function compressImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith("image/") && file.type !== "") {
    throw new Error("That file isn't an image. Choose a photo or screenshot.");
  }

  let decoded: Awaited<ReturnType<typeof decode>>;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error(
      "Couldn't open that image. Try a JPG or PNG, or take a screenshot of it.",
    );
  }

  try {
    const { width: srcW, height: srcH } = sizeOf(decoded.source);
    if (!srcW || !srcH) {
      throw new Error("That image looks empty. Try a different photo.");
    }

    const scale = Math.min(1, MAX_WIDTH / srcW);
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const dataUrl = draw(decoded.source, width, height, JPEG_QUALITY);

    const thumbScale = Math.min(1, THUMB_SIZE / Math.min(srcW, srcH));
    const thumb = draw(
      decoded.source,
      Math.max(1, Math.round(srcW * thumbScale)),
      Math.max(1, Math.round(srcH * thumbScale)),
      THUMB_QUALITY,
    );

    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    if (!base64) {
      throw new Error("Couldn't process that image. Try a different photo.");
    }

    return { base64, mimeType: "image/jpeg", dataUrl, thumb, width, height };
  } finally {
    decoded.release();
  }
}
