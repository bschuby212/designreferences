import type { Aspect, SourceType, ThumbnailType } from "@/lib/storage/types";

export interface LinkPreview {
  title: string;
  url: string;
  siteName: string;
  favicon: string;
  source: SourceType;
  thumbnailUrl: string | null;
  thumbnail: { mime: string; data: string } | null;
  thumbnailType: ThumbnailType;
  screens: string[];
  /** Phone or laptop frame, when the site says which. */
  aspect: Aspect | null;
  /** The site serves one tall full-page capture that should be split into frames. */
  fullPage?: boolean;
  /** The site does not show this item to servers; the user adds the screenshot. */
  needsScreenshot?: boolean;
}
