/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable experimental features for better performance
  experimental: {
    optimizePackageImports: ["@repo/ui", "@radix-ui/react-icons"],
  },

  // Server external packages configuration
  serverExternalPackages: ["jsdom"],

  // Image optimization
  images: {
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        port: "",
        pathname: "/u/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
        pathname: "/opsilia/**",
      },
      {
        protocol: "https",
        hostname: "localhost",
        port: "9000",
        pathname: "/opsilia/**",
      },
      // Support production MinIO endpoints (configure via environment variables if needed)
      ...(process.env.NEXT_PUBLIC_MINIO_ENDPOINT
        ? (() => {
            try {
              const minioUrl = new URL(process.env.NEXT_PUBLIC_MINIO_ENDPOINT);
              return [
                {
                  protocol: minioUrl.protocol.replace(":", ""),
                  hostname: minioUrl.hostname,
                  port: minioUrl.port || undefined,
                  pathname: "/opsilia/**",
                },
              ];
            } catch (error) {
              console.warn(
                "Invalid NEXT_PUBLIC_MINIO_ENDPOINT URL:",
                error instanceof Error ? error.message : String(error),
              );
              return [];
            }
          })()
        : []),
    ],
  },

  // Compression
  compress: true,

  // Security headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },

  // Redirects for old routes
  async redirects() {
    return [
      {
        source: "/projects",
        destination: "/dashboard/developer/projects",
        permanent: true,
      },
      {
        source: "/projects/:id",
        destination: "/dashboard/developer/projects/:id",
        permanent: true,
      },
      {
        source: "/profile",
        destination: "/dashboard/developer/profile",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
