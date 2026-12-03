import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {};

const uploadSourceMaps = process.env.REQUIRE_SOURCE_MAPS === "true";
const release = process.env.VERCEL_GIT_COMMIT_SHA;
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
