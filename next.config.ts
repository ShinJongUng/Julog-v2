import type { NextConfig } from "next";

const immutable = [
  { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["next-mdx-remote"],

  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },

  experimental: {
    // 자주 쓰는 유틸 패키지 최적화 (하위 경로로 자동 변경)
    optimizePackageImports: ["lucide-react", "date-fns"],
    // CSS를 <head>에 인라인해 추가 요청 줄이기
    inlineCss: true,
  },

  images: {
    // Vercel 이미지 변환(/_next/image)을 쓰지 않는다.
    // 글 이미지는 public/posts/<slug>/ 에 미리 줄인 webp로 두고 그대로 내보낸다.
    unoptimized: true,
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
        ],
      },
      { source: "/favicon.ico", headers: immutable },
      { source: "/icons/:path*", headers: immutable },
      { source: "/fonts/:path*", headers: immutable },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/posts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
