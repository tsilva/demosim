import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const handoffSourceMaps = process.env.SENTRY_MAP_HANDOFF === "true";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_R2 === "true"
    ? { assetPrefix: "https://assets-demosim.tsilva.eu/site-assets/next" }
    : {}),
  // Keep the floating development badge off the mobile playback controls.
  devIndicators: false,
  productionBrowserSourceMaps: handoffSourceMaps,
};

const uploadSourceMaps = process.env.REQUIRE_SOURCE_MAPS === "true";
const release = process.env.VERCEL_GIT_COMMIT_SHA;
if (handoffSourceMaps && (!process.env.NEXT_PUBLIC_SENTRY_DSN || !release)) {
  throw new Error("Missing public Sentry DSN or release for encrypted source-map handoff");
}
if (uploadSourceMaps && (!process.env.SENTRY_AUTH_TOKEN || !process.env.NEXT_PUBLIC_SENTRY_DSN || !release)) {
  throw new Error("Missing Sentry build token, public DSN, or release commit");
}

export default withSentryConfig(nextConfig, {
  org: "tsilva",
  project: "demosim",
  authToken: uploadSourceMaps ? process.env.SENTRY_AUTH_TOKEN : undefined,
  release: { name: release, setCommits: false },
  sourcemaps: { disable: !uploadSourceMaps },
  webpack: { disableSentryConfig: !uploadSourceMaps },
  useRunAfterProductionCompileHook: uploadSourceMaps ? undefined : false,
  bundleSizeOptimizations: { excludeDebugStatements: true },
});
