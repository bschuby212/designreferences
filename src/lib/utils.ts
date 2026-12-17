import {
  CANONICAL_NAV_COLLECTIONS,
  HIDDEN_NAV_COLLECTIONS,
} from "@/lib/storage/types";
import { siteItemKey } from "@/lib/preview/sites";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function uid() {
  return crypto.randomUUID();
}

export function now() {
  return Date.now();
}

export function normalizeUrl(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return "";
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    return new URL(withProtocol).toString();
  } catch {
    return "";
  }
}

const TRACKING_PARAMS = /^(utm_.*|ref|ref_src|ref_url|source|fbclid|gclid|igshid|si|s|t|mc_cid|mc_eid)$/i;

/**
 * What a link points at, so the same shot pasted twice is recognised even
 * when the slug, tracking params, "www." or a trailing slash differ.
 * Returns "" for anything that is not a URL.
 */
export function referenceKey(input: string | null | undefined) {
  const normalized = normalizeUrl(input ?? "");
  if (!normalized) return "";
  const url = new URL(normalized);
  const host = url.hostname.replace(/^(www|m|mobile)\./, "").toLowerCase();
  const path = url.pathname.replace(/\/+$/, "");

  const item = siteItemKey(normalized);
  if (item) return item;

  const params = [...url.searchParams.entries()]
    .filter(([name]) => !TRACKING_PARAMS.test(name))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
  return `${host}${path.toLowerCase()}${params ? `?${params}` : ""}`;
}

/** Stable id for a Mobbin/CDN screenshot so clones with different query params collapse. */
export function imageAssetKey(url: string | null | undefined) {
  if (!url) return "";
  const asset = url.match(/\/(?:app_screens|sites)\/([0-9a-f-]{36})/i);
  if (asset) return asset[1].toLowerCase();
  const short = url.match(/\/mcp\/short\/([A-Za-z0-9]+)/);
  if (short) return `short:${short[1]}`;
  return normalizeUrl(url);
}

export function hostnameOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isHiddenNavCollection(name: string) {
  return (HIDDEN_NAV_COLLECTIONS as readonly string[]).includes(name);
}

export function isCanonicalNavCollection(name: string) {
  return (CANONICAL_NAV_COLLECTIONS as readonly string[]).includes(name);
}

/** Display-only product name. Stored titles stay unchanged for search. */
export function productName(title: string) {
  const cleaned = title
    .replace(/\s+(iOS|Android|Web)\b[\s\S]*$/i, "")
    .replace(/\s+section$/i, "")
    .trim();
  return cleaned || title.trim() || "Untitled";
}

/**
 * Lighter image for the canvas: bundled screenshots have 640px copies under
 * /thumbs (scripts/make-thumbs.py), and Mobbin's CDN can resize on request.
 * Anything else (uploads, other hosts) is returned unchanged.
 */
export function canvasSrc(src: string, size: "md" | "sm" = "md") {
  if (src.startsWith("/") && src.includes("/screens/")) {
    const dir = size === "sm" ? "/thumbs-sm/" : "/thumbs/";
    return src.replace("/screens/", dir).replace(/\.(jpe?g|png|webp)$/i, ".webp");
  }
  if (src.startsWith("https://bytescale.mobbin.com/") && /[?&]w=\d+/.test(src)) {
    return src
      .replace(/([?&])w=\d+/, `$1w=${size === "sm" ? 240 : 640}`)
      .replace(/([?&])f=png\b/, "$1f=webp");
  }
  return src;
}

/** What a title says beyond the product: "Revolut iOS Sign-Up Flow" -> "Sign-Up Flow". */
export function titleDetail(title: string) {
  const match = title.match(/\s+(iOS|Android|Web)\s+([\s\S]+)$/i);
  if (!match) return /\s+section$/i.test(title) ? "Section" : "";
  const name = productName(title).toLowerCase();
  return match[2]
    .replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i"), "")
    .trim();
}

export function formatSavedDate(ts: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(ts));
}

export function isMobbinFlow(url?: string | null) {
  return /mobbin\.com\/(?:explore\/)?flows\//i.test(url ?? "");
}

/** Full-page marketing captures (Mobbin sections/sites) vs a single UI screen. */
export function isFullPageCapture(url?: string | null, imageUrl?: string | null) {
  const haystack = `${url ?? ""} ${imageUrl ?? ""}`;
  return /\/sections\//i.test(haystack) || /\/content\/sites\//i.test(haystack);
}

export function isPhoneShot(url?: string | null, imageUrl?: string | null) {
  const haystack = `${url ?? ""} ${imageUrl ?? ""}`;
  return (
    /\/content\/app_screens\//i.test(haystack) ||
    /mobbin\.com\/(?:explore\/)?flows\//i.test(haystack)
  );
}

/** Phone-shaped card well (383×852). Web/desktop always uses 4:3. */
export function isPhoneFrame(
  collectionName?: string | null,
  url?: string | null,
  imageUrl?: string | null,
) {
  if (collectionName === "Mobile Apps" || collectionName === "Onboarding") {
    return true;
  }
  if (collectionName === "Navigation" || collectionName === "Motion") {
    return isPhoneShot(url, imageUrl);
  }
  return false;
}

/** First-viewport crop for full-page website captures (1440×1080 / 4:3). */
export function heroShotUrl(url: string) {
  if (/\/content\/sites\//i.test(url)) {
    const base = url.replace(/\?.*$/, "");
    return `${base}?f=png&w=1440&h=1080&q=70&fit=crop&crop=top`;
  }
  if (/s\.wordpress\.com\/mshots\/v1\//i.test(url)) {
    const base = url.replace(/\?.*$/, "");
    return `${base}?w=1440&h=1080`;
  }
  return url;
}

export function isEncryptedCdn(url: string) {
  return /file\.webp\?enc=/i.test(url);
}

export function isMotionSrc(url?: string | null) {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v|gif)(\?|$)/i.test(url);
}

export function base64ToBlob(data: string, mime: string) {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime || "image/jpeg" });
}

export function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
