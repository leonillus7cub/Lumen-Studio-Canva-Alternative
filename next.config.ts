import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_ID: Date.now().toString(36) },
  // Native AI runtime for the cloud upscaler (/api/upscale)
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  outputFileTracingIncludes: {
    "/api/upscale": ["./public/models/sr/**"],
  },
  // Keep the function small: only the Linux x64 CPU build of ONNX Runtime is needed on Vercel.
  outputFileTracingExcludes: {
    "/api/upscale": [
      "./node_modules/onnxruntime-node/bin/napi-v*/{darwin,win32}/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/x64/libonnxruntime_providers_{cuda,tensorrt}.so",
    ],
  },
  webpack: (config) => {
    // Konva's Node build optionally requires `canvas`; we only render in the browser.
    config.resolve.alias = { ...(config.resolve.alias || {}), canvas: false };
    return config;
  },
};

export default nextConfig;
