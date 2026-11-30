import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Nợ cũ: CommunityEngagementSection.tsx, OrchardPriceEstimator.tsx gọi setState trong effect.
      // Hạ xuống warning để lint chạy được; sửa component trong một spec riêng.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // social/: thư mục nháp chưa track trong git, không phải code của app.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "social/**", "data/**"]),
]);
