import path from "node:path";
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: { unoptimized: true },
  /* This app lives in a folder of the academy's repository; build it on its own */
  turbopack: { root: path.join(__dirname) },
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;

/* Lets `next dev` read Cloudflare bindings, as in production */
initOpenNextCloudflareForDev();
