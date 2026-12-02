import type { NextConfig } from "next";

const tailwindLoader = "@tailwindcss/turbopack";

const nextConfig: NextConfig = {
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: [tailwindLoader],
        as: "*.css",
      },
    },
  },
  webpack(config) {
    config.module.rules.unshift({
      test: /globals\.css$/,
      enforce: "pre",
      use: [tailwindLoader],
    });
    return config;
  },
};

export default nextConfig;

