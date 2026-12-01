/**
 * Xoá toàn bộ dữ liệu bản tin cũ để làm lại theo pipeline mới (spec 001, người dùng duyệt 30/11/2026).
 * Giữ bảng danh mục (growing_districts, cost_parameters) và price_observations.
 * Không đụng data/private/ và data/community-private.sqlite*.
 *
 *   npm run db:reset-reports               # chỉ in số dòng sẽ xoá, thoát mã 1
 *   npm run db:reset-reports -- --confirm  # xoá thật, rồi VACUUM để nén file DB
 */
import fs from "fs";
import path from "path";
import type { Client } from "@libsql/client";
import { getLibsqlClient } from "../src/db";

export const REPORT_TABLES = [
  "daily_reports",
  "china_market_prices",
  "regional_prices_vn",
  "local_supply_outlooks",
  "district_weather_daily",
  "price_forecasts",
  "citations",
] as const;

const STAGING_REPORT_FILE = /^(report|china|fundamentals|vn-prices)-.+\.json$/;

export type ResetResult = {
  applied: boolean;
  counts: Record<(typeof REPORT_TABLES)[number], number>;
  stagingFiles: string[];
};

export async function resetReports(opts: {
  client?: Client;
  stagingDir?: string;
  confirm: boolean;
}): Promise<ResetResult> {
  const client = opts.client ?? getLibsqlClient();
  const stagingDir = opts.stagingDir ?? path.join(process.cwd(), "data", "staging");

  const counts = {} as ResetResult["counts"];
  for (const table of REPORT_TABLES) {
    const r = await client.execute(`SELECT COUNT(*) AS n FROM ${table}`);
    counts[table] = Number(r.rows[0].n);
  }

  const stagingFiles = fs.existsSync(stagingDir)
    ? fs.readdirSync(stagingDir).filter((f) => STAGING_REPORT_FILE.test(f))
    : [];

  if (!opts.confirm) {
    return { applied: false, counts, stagingFiles };
  }

  await client.batch(
    REPORT_TABLES.map((table) => `DELETE FROM ${table}`),
    "write"
  );
  // DELETE không thu nhỏ file và để lại dữ liệu cũ trong trang trống; VACUUM chép lại DB cho gọn (Q12).
  await client.execute("VACUUM");

  fs.mkdirSync(stagingDir, { recursive: true });
  for (const f of stagingFiles) fs.unlinkSync(path.join(stagingDir, f));
  const gitkeep = path.join(stagingDir, ".gitkeep");
  if (!fs.existsSync(gitkeep)) fs.writeFileSync(gitkeep, "");

  return { applied: true, counts, stagingFiles };
}

async function cli() {
  const confirm = process.argv.includes("--confirm");
  const result = await resetReports({ confirm });

  console.log(confirm ? "🗑️  Đã xoá dữ liệu bản tin:" : "Sẽ xoá (chạy lại với --confirm để xoá thật):");
  for (const [table, n] of Object.entries(result.counts)) {
    console.log(`   • ${table}: ${n} dòng`);
  }
  console.log(`   • data/staging: ${result.stagingFiles.length} file`);

  if (!confirm) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  cli()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Lỗi xoá dữ liệu bản tin:", err);
      process.exit(1);
    });
}
