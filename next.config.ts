import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/partner", destination: "/business", permanent: true },
      { source: "/partner/join", destination: "/business/join", permanent: true },
      { source: "/remote-software-engineer", destination: "/remote-it-support", permanent: true },
      { source: "/admin/remote-software", destination: "/admin/remote-it-support", permanent: true },
    ];
  },
};

export default nextConfig;
