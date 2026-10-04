import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactCompiler: true,
};

export default nextConfig;

/* Lets `next dev` read Cloudflare bindings and request.cf, as in production */
initOpenNextCloudflareForDev();
