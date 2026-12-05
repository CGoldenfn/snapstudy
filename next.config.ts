import type { NextConfig } from "next";

// Extra hostnames allowed to load the dev server, comma-separated
// (for example a tunnel: ALLOWED_DEV_ORIGINS=my-app.ngrok-free.app).
const extraDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  // Development only: lets a phone on the same Wi-Fi open the dev server at
  // http://<your-computer-ip>:3000. Next.js blocks non-localhost origins by default.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", ...extraDevOrigins],

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
