import type { NextConfig } from "next";

// Environment-based configuration
const isProd = process.env.NODE_ENV === "production";
const basePathFromEnv = process.env.BASE_PATH ?? "";
const computedBasePath = isProd ? basePathFromEnv : "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: computedBasePath || undefined,
  assetPrefix: computedBasePath ? `${computedBasePath}/` : undefined,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      {
        source: "/:path*.wasm",
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;


