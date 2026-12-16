import type { NextConfig } from "next";

// React rebuilds call stacks with eval() in development only. Without this the console shows an
// error on every page and the Next overlay shows an issue badge; production never gets it.
const scriptSrc =
  process.env.NODE_ENV === "production"
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

const nextConfig: NextConfig = {
  // Only the image build asks for this: it traces just the files the server uses, which is most of
  // the difference between a 1.3 GB image and a small one. `next start` and its tests are unchanged.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Every response would otherwise announce the framework, which only helps someone choosing exploits.
  poweredByHeader: false,
  // The tarot rpc client lives in the route handlers. Bundling the nest packages would try to resolve
  // every optional transport they support (nats, amqp, websockets), so they load from node_modules.
  serverExternalPackages: [
    "@nestjs/common",
    "@nestjs/core",
    "@nestjs/microservices",
    "@cosmic-arcana/sdk",
    "@cosmic-arcana/contracts",
  ],
  productionBrowserSourceMaps: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: `default-src 'self'; ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; font-src 'self'; frame-ancestors 'self'`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
