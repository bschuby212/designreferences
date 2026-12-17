import type { Aspect, SourceType } from "@/lib/storage/types";

/**
 * The reference libraries the app knows how to import from. One entry decides
 * a link's source label, its frame (phone carousel or laptop), how two links
 * to the same item are recognised, and how its page title is cleaned up.
 */
export interface ReferenceSite {
  source: SourceType;
  /** Matched against the hostname without "www.". */
  host: RegExp;
  /** Default frame for items from this site. */
  aspect: Aspect | null;
  /** Stable id for an item, so differing slugs or params don't make a duplicate. */
  itemId?: (path: string, url: URL) => string | null;
  /** Pages list several screens of one flow, collect them all for the carousel. */
  flows?: boolean;
  /** Pages show one tall full-page capture: split it into viewport frames. */
  fullPage?: boolean;
  /** Category when nothing in the title or screens says otherwise. */
  category?: string;
  /**
   * The server can't see the item: the site answers automated requests with a
   * bot check, or renders items in the browser and only shares a site-wide
   * preview image. The link is still recognised; the screenshot is pasted.
   */
  noServerPreview?: "bot-check" | "client-rendered";
  /** The item id in links is the item's name ("/post/stripe"), usable as a title. */
  idIsName?: boolean;
  /** Site taglines appended to page titles, removed from imported titles. */
  titleNoise?: RegExp;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const uuid = (path: string) => path.match(UUID)?.[0].toLowerCase() ?? null;
/** Captured id as written (ids like Savee's are case-sensitive). */
const captured = (re: RegExp) => (path: string) => path.match(re)?.[1] ?? null;
/** First path segment after a prefix, slug only: "/post/linear/" -> "linear". */
const segment = (re: RegExp) => (path: string) => path.match(re)?.[1]?.toLowerCase() ?? null;
const mobileFromPath = (path: string): Aspect =>
  /\/(ios|android|iphone|mobile|app)(\/|$)/i.test(path) ? "portrait" : "landscape";

export const REFERENCE_SITES: ReferenceSite[] = [
  { source: "X", host: /^(x|twitter)\.com$/, aspect: null, itemId: captured(/\/status\/(\d+)/) },
  { source: "Dribbble", host: /^dribbble\.com$/, aspect: "landscape", itemId: captured(/\/shots\/(\d+)/) },
  { source: "Behance", host: /^behance\.net$/, aspect: "landscape", itemId: captured(/\/gallery\/(\d+)/) },
  {
    source: "Figma",
    host: /^figma\.com$/,
    aspect: "landscape",
    itemId: (path, url) => {
      const file = path.match(/\/(?:file|design|proto|community\/file)\/([A-Za-z0-9]+)/)?.[1];
      if (!file) return null;
      const node = url.searchParams.get("node-id");
      return node ? `${file}#${node}` : file;
    },
  },
  {
    source: "Mobbin",
    host: /(^|\.)mobbin\.com$/,
    aspect: null,
    itemId: (path, url) => {
      const id = uuid(path);
      return id ? `${id}${url.hash.toLowerCase()}` : null;
    },
    flows: true,
  },
  { source: "Refero", host: /^refero\.design$/, aspect: null, itemId: uuid, flows: true, noServerPreview: "client-rendered" },
  { source: "Page Flows", host: /^pageflows\.com$/, aspect: null, flows: true, noServerPreview: "bot-check" },
  // Screenlane now forwards to Page Flows.
  { source: "Screenlane", host: /^screenlane\.com$/, aspect: null, flows: true, noServerPreview: "bot-check" },
  { source: "Nicelydone", host: /^nicelydone\.club$/, aspect: "landscape", itemId: uuid, flows: true, noServerPreview: "bot-check" },
  // UI Sources now forwards to screensdesign.com.
  { source: "UI Sources", host: /^(uisources|screensdesign)\.com$/, aspect: "portrait", flows: true },
  { source: "Land-book", category: "Web & Landing Pages", host: /^land-book\.com$/, aspect: "landscape", itemId: captured(/\/websites\/(\d+)/), fullPage: true, noServerPreview: "bot-check" },
  { source: "Lapa Ninja", category: "Web & Landing Pages", host: /^lapa\.ninja$/, aspect: "landscape", itemId: segment(/\/post\/([^/]+)/), idIsName: true, fullPage: true, noServerPreview: "bot-check" },
  { source: "One Page Love", category: "Web & Landing Pages", host: /^onepagelove\.com$/, aspect: "landscape", fullPage: true, titleNoise: /\s*[|–—-]\s*Website Design Inspiration$/i },
  { source: "SaaS Landing Page", category: "Web & Landing Pages", host: /^saaslandingpage\.com$/, aspect: "landscape", fullPage: true, titleNoise: /\s+(landing\s+)?page$/i },
  { source: "Siteinspire", category: "Web & Landing Pages", host: /^siteinspire\.com$/, aspect: "landscape", itemId: captured(/\/websites?\/(\d+)/), noServerPreview: "bot-check" },
  { source: "Minimal Gallery", category: "Web & Landing Pages", host: /^minimal\.gallery$/, aspect: "landscape", titleNoise: /\s+on Minimal Gallery$/i },
  { source: "Httpster", category: "Web & Landing Pages", host: /^httpster\.net$/, aspect: "landscape", titleNoise: /\s*[|–—-]\s*Featured on Httpster$/i },
  { source: "Awwwards", host: /^awwwards\.com$/, aspect: "landscape", category: "Web & Landing Pages", idIsName: true, itemId: segment(/\/sites\/([^/]+)/) },
  // Collect UI builds its pages in the browser; servers only see a site-wide image.
  { source: "Collect UI", category: "Cool stuff", host: /^collectui\.com$/, aspect: null, noServerPreview: "client-rendered" },
  { source: "Cosmos", category: "Cool stuff", host: /^cosmos\.so$/, aspect: null, itemId: captured(/\/e\/(\d+)/) },
  { source: "Savee", category: "Cool stuff", host: /^savee\.(it|com)$/, aspect: null, itemId: captured(/\/i\/([^/]+)/) },
  { source: "Pinterest", host: /^(pinterest\.(com|co\.\w+|\w+)|pin\.it)$/, aspect: null, itemId: captured(/\/pin\/(\d+)/) },
];

function parse(input: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
    const host = url.hostname.replace(/^(www|m|mobile)\./, "").toLowerCase();
    return { url, host, path: url.pathname.replace(/\/+$/, "") };
  } catch {
    return null;
  }
}

export function siteFor(input: string): ReferenceSite | null {
  const parsed = parse(input);
  if (!parsed) return null;
  return REFERENCE_SITES.find((site) => site.host.test(parsed.host)) ?? null;
}

/** "refero:<uuid>" style identity, or null when the site has no id in this link. */
export function siteItemKey(input: string): string | null {
  const parsed = parse(input);
  if (!parsed) return null;
  const site = REFERENCE_SITES.find((entry) => entry.host.test(parsed.host));
  const id = site?.itemId?.(parsed.path, parsed.url);
  return site && id ? `${site.source.toLowerCase()}:${id}` : null;
}

/** Phone or laptop frame for a link, from the site and its path. */
export function siteAspect(input: string): Aspect | null {
  const site = siteFor(input);
  const parsed = parse(input);
  if (!site || !parsed) return null;
  if (site.aspect) return site.aspect;
  return site.flows ? mobileFromPath(parsed.path) : null;
}

/** "Linear — Land-book" -> "Linear", for every known site name and tagline. */
export function cleanSiteTitle(title: string, url?: string) {
  const names = REFERENCE_SITES.filter((site) => site.source !== "X").map((site) =>
    site.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
  const suffix = new RegExp(`\\s*[|–—·:-]\\s*(?:${names.join("|")})\\b.*$`, "i");
  // Site name first, then the site's own tagline ("Trustly page - SaaS Landing Page" -> "Trustly").
  let cleaned = title.replace(suffix, "");
  const noise = url ? siteFor(url)?.titleNoise : undefined;
  if (noise) cleaned = cleaned.replace(noise, "");
  return cleaned.trim() || title.trim();
}

/** The site's own default category, for links nothing else places. */
export function siteCategory(input: string | undefined): string | null {
  return input ? (siteFor(input)?.category ?? null) : null;
}

/** A readable title from the link alone, for sites the server can't read. */
export function titleFromPath(input: string): string {
  const parsed = parse(input);
  if (!parsed) return "";
  const site = siteFor(input);
  // An item id ("/i/AbC123") is not a name.
  const id = site?.idIsName ? undefined : site?.itemId?.(parsed.path, parsed.url)?.toLowerCase();
  const words = parsed.path
    .split("/")
    .filter(Boolean)
    .reverse()
    .map((part) => decodeURIComponent(part).replace(UUID, "").replace(/^\d+-?/, ""))
    .find((part) => /[a-z]/i.test(part) && part.toLowerCase() !== id && !/^(websites?|post|screens?|flows?|s|e|i|apps?|sites?|ios|android|web)$/i.test(part));
  const name = words
    ?.split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
  return name || (site ? `${site.source} reference` : "");
}
