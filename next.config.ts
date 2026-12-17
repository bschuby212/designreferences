import type { NextConfig } from "next";

// PAGES_BASE (e.g. "/designreferences") builds a static export for GitHub
// Pages; scripts/build-pages.sh sets it. Normal dev/build is unchanged.
const pagesBase = process.env.PAGES_BASE;

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
  ...(pagesBase
    ? {
        output: "export",
        basePath: pagesBase,
        trailingSlash: true,
        images: { unoptimized: true },
        env: { NEXT_PUBLIC_BASE_PATH: pagesBase },
      }
    : {}),
};

export default nextConfig;
