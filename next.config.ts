import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/partner", destination: "/business", permanent: true },
      { source: "/partner/join", destination: "/business/join", permanent: true },
    ];
  },
};

export default nextConfig;
