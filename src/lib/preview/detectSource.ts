import type { SourceType } from "@/lib/storage/types";
import { siteFor } from "./sites";

export function detectSource(url: string): SourceType {
  return siteFor(url)?.source ?? "Website";
}
