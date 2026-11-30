import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTables } from "./init-db";
import { REPORT_TABLES, resetReports } from "./reset-reports";

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "reset-test-"));
afterAll(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

let n = 0;
let client: Client;
let dataDir: string;
let stagingDir: string;

async function count(table: string): Promise<number> {
  const r = await client.execute(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(r.rows[0].n);
}

async function seedFixture() {
  await client.executeMultiple(`
    INSERT INTO growing_districts VALUES ('cai_lay','Cai Lậy','Tiền Giang','VN','mien_tay',10.4,106.1,1,1,0.1,'[1]','');
    INSERT INTO growing_districts VALUES ('krong_pac','Krông Pắc','Đắk Lắk','VN','tay_nguyen',12.7,108.3,1,1,0.1,'[9]','');
    INSERT INTO cost_parameters VALUES ('mien_tay',18000,1,1,1,0.09,0.8,1,0.05,0.05,1,4000,'2026-11-12');
    INSERT INTO daily_reports VALUES ('2026-11-12',3831,0.4,'x','x',0.4,'x',0.3,'x','x','x','2026-11-12');
    INSERT INTO daily_reports VALUES ('2026-11-13',3831,0.4,'x','x',0.4,'x',0.3,'x','x','x','2026-11-13');
    INSERT INTO china_market_prices (report_date,market_code,market_name,origin_country,variety,grade,raw_quote_text,price_cny_per_kg_min,price_cny_per_kg_avg,price_cny_per_kg_max) VALUES ('2026-11-12','jiaxing_zj','x','VN','monthong','mixed','x',44.4,44.4,44.4);
    INSERT INTO regional_prices_vn (report_date,region,variety,grade,fair_value_warehouse_vnd,netback_breakdown_json) VALUES ('2026-11-12','mien_tay','monthong','A',90000,'{}');
    INSERT INTO local_supply_outlooks (report_date,region,harvest_stage,supply_condition) VALUES ('2026-11-12','mien_tay','early_harvest','tight');
    INSERT INTO district_weather_daily (report_date,district_code,rain_past_3d_mm,rain_past_7d_mm,rain_next_5d_mm,heavy_rain_days_next_5d,avg_humidity_pct,temp_min_c,temp_max_c) VALUES ('2026-11-12','cai_lay',1,1,1,0,80,24,32);
    INSERT INTO price_forecasts (report_date,region,variety,grade,horizon_days,target_date,low_vnd,base_vnd,high_vnd,drivers_json) VALUES ('2026-11-12','mien_tay','monthong','A',3,'2026-11-15',1,2,3,'{}');
    INSERT INTO citations (report_date,source_name,country,tier,category,url,published_date,raw_snippet,summary_vi) VALUES ('2026-11-12','x','VN',2,'vn_warehouse','https://a.vn','2026-11-12','x','x');
  `);
}

const STAGING_FILES = [
  "report-2026-11-12.json",
  "china-2026-11-12.json",
  "fundamentals-2026-11-12.json",
  "vn-prices-2026-11-17.json",
];

beforeEach(async () => {
  const root = path.join(tmpRoot, `case-${n++}`);
  dataDir = path.join(root, "data");
  stagingDir = path.join(dataDir, "staging");
  fs.mkdirSync(stagingDir, { recursive: true });
  fs.mkdirSync(path.join(dataDir, "private"));
  fs.writeFileSync(path.join(dataDir, "private", "keep.json"), "{}");
  fs.writeFileSync(path.join(dataDir, "community-private.sqlite"), "x");
  fs.writeFileSync(path.join(stagingDir, "notes.md"), "giữ lại");
  for (const f of STAGING_FILES) fs.writeFileSync(path.join(stagingDir, f), "{}");

  client = createClient({ url: `file:${path.join(dataDir, "durian.sqlite")}` });
  await createTables(client);
  await seedFixture();
});

describe("resetReports", () => {
  it("AC13 — confirm: 7 bảng bản tin về 0, giữ growing_districts và cost_parameters", async () => {
    const refBefore = {
      gd: (await client.execute("SELECT * FROM growing_districts ORDER BY code")).rows,
      cp: (await client.execute("SELECT * FROM cost_parameters ORDER BY region")).rows,
    };

    const result = await resetReports({ client, stagingDir, confirm: true });

    expect(result.applied).toBe(true);
    expect(result.counts.daily_reports).toBe(2);
    for (const t of REPORT_TABLES) expect(await count(t)).toBe(0);
    expect((await client.execute("SELECT * FROM growing_districts ORDER BY code")).rows).toEqual(refBefore.gd);
    expect((await client.execute("SELECT * FROM cost_parameters ORDER BY region")).rows).toEqual(refBefore.cp);
  });

  it("AC13 — đúng 7 bảng", () => {
    expect([...REPORT_TABLES].sort()).toEqual(
      [
        "daily_reports", "china_market_prices", "regional_prices_vn", "local_supply_outlooks",
        "district_weather_daily", "price_forecasts", "citations",
      ].sort()
    );
  });

  it("AC14 — không confirm: chỉ trả số dòng, DB và staging không đổi", async () => {
    const result = await resetReports({ client, stagingDir, confirm: false });

    expect(result.applied).toBe(false);
    expect(result.counts).toEqual({
      daily_reports: 2,
      china_market_prices: 1,
      regional_prices_vn: 1,
      local_supply_outlooks: 1,
      district_weather_daily: 1,
      price_forecasts: 1,
      citations: 1,
    });
    expect(result.stagingFiles.sort()).toEqual([...STAGING_FILES].sort());
    expect(await count("daily_reports")).toBe(2);
    for (const f of STAGING_FILES) expect(fs.existsSync(path.join(stagingDir, f))).toBe(true);
  });

  it("AC15 — confirm: xoá file staging bản tin, giữ thư mục + .gitkeep, không đụng private", async () => {
    await resetReports({ client, stagingDir, confirm: true });

    expect(fs.readdirSync(stagingDir).sort()).toEqual([".gitkeep", "notes.md"]);
    expect(fs.existsSync(path.join(dataDir, "private", "keep.json"))).toBe(true);
    expect(fs.existsSync(path.join(dataDir, "community-private.sqlite"))).toBe(true);
  });

  it("DB đã rỗng: chạy được, mọi bảng 0", async () => {
    await resetReports({ client, stagingDir, confirm: true });
    const again = await resetReports({ client, stagingDir, confirm: true });
    expect(Object.values(again.counts).every((c) => c === 0)).toBe(true);
    expect(again.stagingFiles).toEqual([]);
  });

  it("không xoá price_observations", async () => {
    await client.execute(
      "INSERT INTO price_observations (report_date,source,source_family,region,variety,grade,price_basis,price_min_vnd,price_max_vnd,quote_text,source_url,method,created_at) VALUES ('2026-12-01','thuongtruong','banggianongsan','mien_tay','monthong','A','warehouse',1,1,'1','https://a.vn','agent','x')"
    );
    await resetReports({ client, stagingDir, confirm: true });
    expect(await count("price_observations")).toBe(1);
  });

  it("CLI có --confirm: thoát mã 0 và xoá thật", async () => {
    const run = spawnSync(
      path.join(process.cwd(), "node_modules", ".bin", "tsx"),
      [path.join(process.cwd(), "scripts", "reset-reports.ts"), "--confirm"],
      { cwd: path.dirname(dataDir), encoding: "utf-8", env: { ...process.env, DATABASE_URL: "" } }
    );
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain("daily_reports: 2 dòng");
    expect(await count("daily_reports")).toBe(0);
    expect(fs.readdirSync(stagingDir).sort()).toEqual([".gitkeep", "notes.md"]);
  });
});
