import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* standard config */
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
