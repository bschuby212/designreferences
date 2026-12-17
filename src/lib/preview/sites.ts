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
  { source: "Refero", host: /^refero\.design$/, aspect: null, itemId: uuid, flows: true },
  { source: "Page Flows", host: /^pageflows\.com$/, aspect: null, flows: true },
  { source: "Screenlane", host: /^screenlane\.com$/, aspect: null, flows: true },
  { source: "Nicelydone", host: /^nicelydone\.club$/, aspect: "landscape", itemId: uuid, flows: true },
  { source: "UI Sources", host: /^uisources\.com$/, aspect: "portrait", flows: true },
  { source: "Land-book", category: "Web & Landing Pages", host: /^land-book\.com$/, aspect: "landscape", itemId: captured(/\/websites\/(\d+)/), fullPage: true },
  { source: "Lapa Ninja", category: "Web & Landing Pages", host: /^lapa\.ninja$/, aspect: "landscape", itemId: segment(/\/post\/([^/]+)/), fullPage: true },
  { source: "One Page Love", category: "Web & Landing Pages", host: /^onepagelove\.com$/, aspect: "landscape", fullPage: true },
  { source: "SaaS Landing Page", category: "Web & Landing Pages", host: /^saaslandingpage\.com$/, aspect: "landscape", fullPage: true },
  { source: "Godly", category: "Web & Landing Pages", host: /^godly\.website$/, aspect: "landscape" },
  { source: "Siteinspire", category: "Web & Landing Pages", host: /^siteinspire\.com$/, aspect: "landscape", itemId: captured(/\/websites?\/(\d+)/) },
  { source: "Minimal Gallery", category: "Web & Landing Pages", host: /^minimal\.gallery$/, aspect: "landscape" },
  { source: "Httpster", category: "Web & Landing Pages", host: /^httpster\.net$/, aspect: "landscape" },
  { source: "Awwwards", host: /^awwwards\.com$/, aspect: "landscape", category: "Web & Landing Pages", itemId: segment(/\/sites\/([^/]+)/) },
  { source: "Collect UI", category: "Cool stuff", host: /^collectui\.com$/, aspect: null },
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

/** "Linear — Land-book" -> "Linear", for every known site name. */
export function cleanSiteTitle(title: string) {
  const names = REFERENCE_SITES.filter((site) => site.source !== "X").map((site) => site.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const suffix = new RegExp(`\\s*[|–—·:-]\\s*(?:${names.join("|")})\\b.*$`, "i");
  return title.replace(suffix, "").trim();
}

/** The site's own default category, for links nothing else places. */
export function siteCategory(input: string | undefined): string | null {
  return input ? (siteFor(input)?.category ?? null) : null;
}
