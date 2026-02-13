import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@wavlake/ecash"],
  turbopack: {
    resolveAlias: {
      // Turbopack config placeholder
    },
    resolveExtensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
  },
  webpack: (config) => {
    // The ecash package uses .js extensions in its TypeScript imports
    // (e.g., `from './src/types.js'`) but ships raw .ts/.tsx files.
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

export default nextConfig;
