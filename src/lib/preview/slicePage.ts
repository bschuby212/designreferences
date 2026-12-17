"use client";

/** Desktop viewport ratio used by the seeded long-page captures (1440 × 1080). */
const FRAME_RATIO = 1080 / 1440;
const MAX_WIDTH = 1440;
const MAX_FRAMES = 5;

export interface PageFrame {
  src: string;
  label: string;
}

/**
 * Splits one tall full-page capture into evenly spaced viewport frames (top,
 * a few sections, lower), so a landing page pages through the carousel the
 * way the seeded ones do instead of showing as one squashed strip. Returns
 * null when the image is not tall enough to need it.
 */
export async function sliceFullPage(blob: Blob): Promise<PageFrame[] | null> {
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
  const screensTall = height / frameHeight;
  const count =
    screensTall < 2.6 ? 2 : Math.min(MAX_FRAMES, Math.max(3, Math.round(screensTall / 2.2)));
  const tops = Array.from({ length: count }, (_, index) =>
    Math.round((lower * index) / (count - 1)),
  );
  const scale = Math.min(1, MAX_WIDTH / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(frameHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return null;
  }

  const frames: PageFrame[] = [];
  tops.forEach((top, index) => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, top, width, frameHeight, 0, 0, canvas.width, canvas.height);
    const label =
      index === 0
        ? "Top"
        : index === count - 1
          ? "Lower"
          : count === 3
            ? "Middle"
            : `Section ${index + 1}`;
    frames.push({ src: canvas.toDataURL("image/webp", 0.82), label });
  });
  bitmap.close();
  return frames;
}
