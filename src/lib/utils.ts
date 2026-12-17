import {
  CANONICAL_NAV_COLLECTIONS,
  HIDDEN_NAV_COLLECTIONS,
} from "@/lib/storage/types";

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
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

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
  const match = (re: RegExp) => path.match(re)?.[1];

  if (host.endsWith("mobbin.com")) {
    const id = path.match(UUID)?.[0];
    if (id) return `mobbin:${id.toLowerCase()}${url.hash ? url.hash.toLowerCase() : ""}`;
  }
  if (host === "dribbble.com") {
    const id = match(/\/shots\/(\d+)/);
    if (id) return `dribbble:${id}`;
  }
  if (host === "behance.net") {
    const id = match(/\/gallery\/(\d+)/);
    if (id) return `behance:${id}`;
  }
  if (host.startsWith("pinterest.") || host === "pin.it") {
    const id = match(/\/pin\/(\d+)/);
    if (id) return `pinterest:${id}`;
  }
  if (host === "x.com" || host === "twitter.com") {
    const id = match(/\/status\/(\d+)/);
    if (id) return `x:${id}`;
  }
  if (host === "figma.com") {
    const id = match(/\/(?:file|design|proto|community\/file)\/([A-Za-z0-9]+)/);
    if (id) return `figma:${id}${url.searchParams.get("node-id") ? `#${url.searchParams.get("node-id")}` : ""}`;
  }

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
