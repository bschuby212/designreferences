"use client";

/** Desktop viewport ratio used by the seeded long-page captures (1440 × 1080). */
const FRAME_RATIO = 1080 / 1440;
const MAX_WIDTH = 1440;

/**
 * Splits one tall full-page capture into top, middle and lower viewport
 * frames, so a landing page pages through the carousel the way the seeded
 * ones do instead of showing as one squashed strip. Returns null when the
 * image is not tall enough to need it.
 */
export async function sliceFullPage(blob: Blob): Promise<string[] | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return null;
  }
  const { width, height } = bitmap;
  const frameHeight = Math.round(width * FRAME_RATIO);
  if (width === 0 || height < frameHeight * 1.6) {
    bitmap.close();
    return null;
  }

  const lower = height - frameHeight;
  const tops = height >= frameHeight * 2.6 ? [0, Math.round(lower / 2), lower] : [0, lower];
  const scale = Math.min(1, MAX_WIDTH / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(frameHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return null;
  }

  const frames: string[] = [];
  for (const top of tops) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, top, width, frameHeight, 0, 0, canvas.width, canvas.height);
    frames.push(canvas.toDataURL("image/webp", 0.82));
  }
  bitmap.close();
  return frames;
}
