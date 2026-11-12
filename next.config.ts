import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Đảm bảo Vercel Serverless đóng gói kèm file SQLite khi chạy SSR / ISR
  outputFileTracingIncludes: {
    "/*": ["./data/durian.sqlite"],
  },
};

export default nextConfig;

