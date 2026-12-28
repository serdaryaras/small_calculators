import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/structural-heat-loss",
          destination: "/structural-tank-heat.html",
        },
        {
          source: "/tank-capacities",
          destination: "/marine-fuel-planner/index.html",
        },
        {
          source: "/tank-capacities/:path*",
          destination: "/marine-fuel-planner/index.html",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: "/tank-cap/index.html", destination: "/tank-capacities", permanent: false },
      { source: "/tank-cap", destination: "/tank-capacities", permanent: false },
      { source: "/marine-fuel-planner/index.html", destination: "/tank-capacities", permanent: false },
      { source: "/other-tanks", destination: "/tank-capacities/other-tanks", permanent: false },
      { source: "/diger-tanklar", destination: "/tank-capacities/other-tanks", permanent: false },
    ];
  },
};

export default nextConfig;
