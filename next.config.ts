import type { NextConfig } from "next";

const isStaticExport = process.env.BUILD_TARGET === "capacitor";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  serverExternalPackages: ["msedge-tts", "ws"],
  ...(isStaticExport
    ? {
        output: "export" as const,
        distDir: ".next-static",
        images: {
          unoptimized: true,
        },
        trailingSlash: true,
      }
    : {
        images: {
          remotePatterns: [
            {
              protocol: "https" as const,
              hostname: "images.unsplash.com",
            },
            {
              protocol: "https" as const,
              hostname: "**.supabase.co",
            },
            {
              protocol: "https" as const,
              hostname: "**.mux.com",
            },
          ],
        },
        headers: async () => [
          {
            source: "/(.*)",
            headers: [
              {
                key: "Strict-Transport-Security",
                value: "max-age=63072000; includeSubDomains; preload",
              },
              { key: "X-Content-Type-Options", value: "nosniff" },
              { key: "X-Frame-Options", value: "SAMEORIGIN" },
              { key: "X-DNS-Prefetch-Control", value: "off" },
              { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              {
                key: "Permissions-Policy",
                value: "camera=(self), microphone=(self), geolocation=(), payment=(self)",
              },
              {
                key: "Content-Security-Policy",
                value: [
                  "default-src 'self'",
                  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.zoom.us https://www.youtube.com https://s.ytimg.com",
                  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.zoom.us",
                  "img-src 'self' data: blob: https:",
                  "font-src 'self' data: https://fonts.gstatic.com https://*.zoom.us",
                  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.mux.com https://*.zoom.us wss://*.zoom.us https://*.livekit.cloud wss://*.livekit.cloud",
                  "media-src 'self' blob: data: https://*.supabase.co https://*.mux.com",
                  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://drive.google.com https://*.zoom.us https://*.mux.com",
                  "worker-src 'self' blob:",
                  "object-src 'none'",
                  "base-uri 'self'",
                  "form-action 'self'",
                  "frame-ancestors 'self'",
                ].join("; "),
              },
            ],
          },
          {
            source: "/sw.js",
            headers: [
              {
                key: "Cache-Control",
                value: "no-cache, no-store, must-revalidate",
              },
            ],
          },
        ],
      }),

  eslint: {
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
