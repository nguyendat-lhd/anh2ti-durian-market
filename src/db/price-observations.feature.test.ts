import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { drizzle } from "drizzle-orm/libsql";
import { afterAll, expect, vi } from "vitest";
import { createTables } from "../../scripts/init-db";
import { REPORT_TABLES, resetReports, type ResetResult } from "../../scripts/reset-reports";
import { loadPolicy, sourceFamilyOf, type Policy } from "@/lib/policy";
import {
  PriceObservationInputSchema,
  assertPriceInQuote,
  type PriceObservationInput,
} from "@/lib/validation/observation-schema";
import * as schema from "./schema";
import * as observationsModule from "./observations";
import {
  getObservationsByDate,
  insertObservations,
  resetObservationStatuses,
  setObservationStatus,
  type Db,
  type PriceObservation,
} from "./observations";

// AC16: các truy vấn trang web dùng getDb() → trỏ về DB tạm của kịch bản đang chạy.
const dbRef = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/db", () => ({
  getDb: () => dbRef.current,
  getLibsqlClient: () => {
    throw new Error("không dùng trong test");
  },
}));

const ROOT = process.cwd();
const feature = await loadFeature(
  path.join(ROOT, "docs/specs/001-price-observations/acceptance.feature"),
  { language: "vi" }
);

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "spec001-"));
afterAll(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));

// ---------- fixture ----------

const OLD_TABLES = [
  "growing_districts", "cost_parameters", "daily_reports", "china_market_prices",
  "regional_prices_vn", "local_supply_outlooks", "district_weather_daily",
  "price_forecasts", "citations",
];

const STAGING_FILES = [
  "report-2026-11-12.json",
  "china-2026-11-12.json",
  "fundamentals-2026-11-12.json",
  "vn-prices-2026-11-17.json",
];

const policy: Policy = loadPolicy(path.join(ROOT, "config", "policy.yaml"));

const sample: PriceObservationInput = {
  reportDate: "2026-12-01",
  source: "thuongtruong",
  region: "tay_nguyen",
  province: "Đắk Lắk",
  variety: "monthong",
  grade: "A",
  priceBasis: "warehouse",
  priceMinVnd: 86000,
  priceMaxVnd: 86000,
  quoteText: "Đắk Lắk: Thái A 86.000 đồng/kg",
  sourceUrl: "https://thuongtruong.com.vn/news/abc.html",
  method: "agent",
};

const threeValid: PriceObservationInput[] = [
  sample,
  { ...sample, province: "Lâm Đồng", priceMinVnd: 78000, priceMaxVnd: 78000, quoteText: "Lâm Đồng: Thái A 78.000 đồng/kg" },
  {
    ...sample,
    source: "doanhnghiephoinhap",
    region: "mien_tay",
    province: null,
    priceMinVnd: 90000,
    priceMaxVnd: 100000,
    quoteText: "Tây Nam Bộ: Thái A 90.000 – 100.000",
    sourceUrl: "https://doanhnghiephoinhap.vn/abc.html",
  },
];

type Env = { root: string; dataDir: string; stagingDir: string; client: Client; db: Db };
let caseNo = 0;

function newEnv(): Env {
  const root = path.join(tmpRoot, `case-${caseNo++}`);
  const dataDir = path.join(root, "data");
  const stagingDir = path.join(dataDir, "staging");
  fs.mkdirSync(stagingDir, { recursive: true });
  const client = createClient({ url: `file:${path.join(dataDir, "durian.sqlite")}` });
  const db = drizzle(client, { schema });
  dbRef.current = db;
  return { root, dataDir, stagingDir, client, db };
}

async function count(client: Client, table: string): Promise<number> {
  const r = await client.execute(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(r.rows[0].n);
}

async function seedReports(env: Env) {
  await env.client.executeMultiple(`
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
  for (const f of STAGING_FILES) fs.writeFileSync(path.join(env.stagingDir, f), "{}");
  fs.writeFileSync(path.join(env.stagingDir, "notes.md"), "giữ lại");
  fs.mkdirSync(path.join(env.dataDir, "private"), { recursive: true });
  fs.writeFileSync(path.join(env.dataDir, "private", "keep.json"), "{}");
  fs.writeFileSync(path.join(env.dataDir, "community-private.sqlite"), "x");
}

async function snapshotOldTables(client: Client) {
  return Promise.all(
    OLD_TABLES.map(async (t) => ({
      t,
      n: await count(client, t),
      cols: (await client.execute(`PRAGMA table_info(${t})`)).rows.map((r) => String(r.name)),
    }))
  );
}

function runNpm(env: Env, script: string, args: string[] = []) {
  const file = { "db:reset-reports": "reset-reports.ts", "intel:verify": "verify-db.ts" }[script];
  if (!file) throw new Error(`không biết lệnh ${script}`);
  return spawnSync(
    path.join(ROOT, "node_modules", ".bin", "tsx"),
    [path.join(ROOT, "scripts", file), ...args],
    { cwd: env.root, encoding: "utf-8", env: { ...process.env, DATABASE_URL: "" } }
  );
}

/** "undefined" → undefined, còn lại JSON ("" chuỗi, số). */
function parseCell(raw: string): unknown {
  return raw === "undefined" ? undefined : JSON.parse(raw);
}

async function expectThrows(fn: () => Promise<unknown>, message?: string) {
  let error: unknown;
  try {
    await fn();
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(Error);
  if (message) expect((error as Error).message).toContain(message);
}

// ---------- kịch bản ----------

describeFeature(feature, ({ Scenario, ScenarioOutline }) => {
  // ----- Bảng và schema -----

  Scenario("Tạo bảng trên DB trống", ({ Given, When, Then, And }) => {
    let env: Env;
    Given("một DB SQLite trống", () => {
      env = newEnv();
    });
    When("chạy createTables", async () => {
      await createTables(env.client);
    });
    Then('bảng "price_observations" có đúng 17 cột theo mục 5 của spec', async () => {
      const cols = (await env.client.execute("PRAGMA table_info(price_observations)")).rows.map(
        (r) => String(r.name)
      );
      expect(cols).toEqual([
        "id", "report_date", "source", "source_family", "region", "province", "variety",
        "grade", "price_basis", "price_min_vnd", "price_max_vnd", "quote_text", "source_url",
        "method", "status", "reject_reason", "created_at",
      ]);
    });
    And('có index "idx_observations_date" không unique', async () => {
      const rows = (await env.client.execute("PRAGMA index_list(price_observations)")).rows;
      expect(rows.find((r) => r.name === "idx_observations_date")?.unique).toBe(0);
    });
    And('có index "uq_observations_cell" unique', async () => {
      const rows = (await env.client.execute("PRAGMA index_list(price_observations)")).rows;
      expect(rows.find((r) => r.name === "uq_observations_cell")?.unique).toBe(1);
    });
  });

  Scenario("Chạy createTables lần hai không mất dữ liệu", ({ Given, When, Then }) => {
    let env: Env;
    Given('một DB đã có bảng "price_observations" với 3 observation', async () => {
      env = newEnv();
      await createTables(env.client);
      await insertObservations(threeValid, { db: env.db, policy });
    });
    When("chạy createTables", async () => {
      await createTables(env.client);
    });
    Then('bảng "price_observations" có 3 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(3);
    });
  });

  Scenario("Thêm bảng mới không đụng 9 bảng cũ", ({ Given, When, Then, And }) => {
    let env: Env;
    let before: Awaited<ReturnType<typeof snapshotOldTables>>;
    Given("một DB chỉ có 9 bảng cũ, đã có dữ liệu bản tin", async () => {
      env = newEnv();
      await createTables(env.client);
      await env.client.execute("DROP TABLE price_observations");
      await seedReports(env);
      before = await snapshotOldTables(env.client);
      expect(before.find((s) => s.t === "daily_reports")?.n).toBe(2);
    });
    When("chạy createTables", async () => {
      await createTables(env.client);
    });
    Then("9 bảng cũ giữ nguyên cột và số dòng", async () => {
      expect(await snapshotOldTables(env.client)).toEqual(before);
    });
    And('có thêm bảng "price_observations"', async () => {
      const r = await env.client.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='price_observations'"
      );
      expect(r.rows).toHaveLength(1);
    });
  });

  // ----- Kiểm hợp lệ -----

  Scenario("Observation hợp lệ được chấp nhận", ({ Given, When, Then }) => {
    let obs: PriceObservationInput;
    let ok = false;
    Given(
      'observation mẫu: ngày "2026-12-01", nguồn "thuongtruong", vùng "tay_nguyen", tỉnh "Đắk Lắk", giống "monthong", loại "A", cơ sở giá "warehouse", giá 86000 – 86000, câu gốc "Đắk Lắk: Thái A 86.000 đồng/kg", cách lấy "agent"',
      () => {
        obs = { ...sample };
      }
    );
    When("kiểm bằng PriceObservationInputSchema", () => {
      ok = PriceObservationInputSchema.safeParse(obs).success;
    });
    Then("kết quả hợp lệ", () => {
      expect(ok).toBe(true);
    });
  });

  ScenarioOutline("Observation sai bị từ chối", ({ Given, When, Then, And }, variables) => {
    let obs: Record<string, unknown>;
    let ok = true;
    Given("observation mẫu hợp lệ", () => {
      obs = { ...sample };
    });
    And('đổi trường "<trường>" thành <giá trị>', () => {
      const value = parseCell(variables["giá trị"]);
      if (value === undefined) delete obs[variables["trường"]];
      else obs[variables["trường"]] = value;
    });
    When("kiểm bằng PriceObservationInputSchema", () => {
      ok = PriceObservationInputSchema.safeParse(obs).success;
    });
    Then("kết quả bị từ chối", () => {
      expect(ok).toBe(false);
    });
  });

  ScenarioOutline("Giá phải có mặt trong câu gốc", ({ Given, When, Then }, variables) => {
    let obs: PriceObservationInput;
    let result: ReturnType<typeof assertPriceInQuote>;
    Given('observation có câu gốc "Thái A 95.000 – 98.000 đ/kg" và giá <min> – <max>', () => {
      obs = {
        ...sample,
        quoteText: "Thái A 95.000 – 98.000 đ/kg",
        priceMinVnd: Number(variables.min),
        priceMaxVnd: Number(variables.max),
      };
    });
    When("gọi assertPriceInQuote", () => {
      result = assertPriceInQuote(obs);
    });
    Then('kết quả là "<kết quả>"', () => {
      const expected = variables["kết quả"];
      if (expected === "ok") expect(result).toEqual({ ok: true });
      else expect(result).toEqual({ ok: false, reason: expected });
    });
  });

  // ----- Họ nguồn -----

  ScenarioOutline("Gán họ nguồn theo config/policy.yaml", ({ Given, When, Then }, variables) => {
    let p: Policy;
    let family: string;
    Given('policy đọc từ "config/policy.yaml"', () => {
      p = loadPolicy(path.join(ROOT, "config", "policy.yaml"));
    });
    When('tra họ nguồn của "<nguồn>"', () => {
      family = sourceFamilyOf(variables["nguồn"], p);
    });
    Then('họ nguồn là "<họ>"', () => {
      expect(family).toBe(variables["họ"]);
    });
  });

  Scenario("Nguồn chưa khai báo thì không ghi được", ({ Given, When, Then, And }) => {
    let env: Env;
    let attempt: Promise<unknown>;
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When('ghi 2 observation, trong đó 1 có nguồn "vietnambiz"', () => {
      attempt = insertObservations(
        [sample, { ...sample, source: "vietnambiz", province: "Gia Lai" }],
        { db: env.db, policy }
      );
      attempt.catch(() => {});
    });
    Then('ném lỗi "nguồn chưa khai báo: vietnambiz"', async () => {
      await expectThrows(() => attempt, "nguồn chưa khai báo: vietnambiz");
    });
    And('bảng "price_observations" có 0 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(0);
    });
  });

  Scenario("Một nguồn nằm trong hai họ là lỗi cấu hình", ({ Given, When, Then }) => {
    let file: string;
    let error: unknown;
    Given('file policy có họ "a" gồm "x, y" và họ "b" gồm "y"', () => {
      file = path.join(tmpRoot, `dup-${caseNo++}.yaml`);
      fs.writeFileSync(file, "source_families:\n  a: [x, y]\n  b: [y]\n");
    });
    When("đọc policy", () => {
      try {
        loadPolicy(file);
      } catch (e) {
        error = e;
      }
    });
    Then('ném lỗi có chữ "y"', () => {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toMatch(/nguồn y nằm trong 2 họ/);
    });
  });

  // ----- Ghi và đọc -----

  Scenario("Ghi rồi đọc theo ngày", ({ Given, When, Then, And }) => {
    let env: Env;
    let inserted: number;
    let rows: PriceObservation[];
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When('ghi 3 observation hợp lệ của ngày "2026-12-01"', async () => {
      inserted = await insertObservations(threeValid, { db: env.db, policy });
    });
    Then("insertObservations trả về 3", () => {
      expect(inserted).toBe(3);
    });
    And(
      'getObservationsByDate "2026-12-01" trả về 3 dòng có status "pending" và không có lý do loại',
      async () => {
        rows = await getObservationsByDate("2026-12-01", env.db);
        expect(rows).toHaveLength(3);
        for (const r of rows) {
          expect(r.status).toBe("pending");
          expect(r.rejectReason).toBeNull();
        }
      }
    );
    And('dòng nguồn "thuongtruong" có họ nguồn "banggianongsan"', () => {
      const tt = rows.filter((r) => r.source === "thuongtruong");
      expect(tt.length).toBeGreaterThan(0);
      for (const r of tt) expect(r.sourceFamily).toBe("banggianongsan");
    });
  });

  Scenario("Trùng khoá trong cùng một lần ghi thì không ghi gì", ({ Given, When, Then, And }) => {
    let env: Env;
    let attempt: Promise<unknown>;
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When("ghi 3 observation trong đó 2 dòng trùng khoá", () => {
      attempt = insertObservations([threeValid[1], sample, { ...sample }], { db: env.db, policy });
      attempt.catch(() => {});
    });
    Then("ném lỗi", async () => {
      await expectThrows(() => attempt);
    });
    And('bảng "price_observations" có 0 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(0);
    });
  });

  Scenario("Trùng với dòng đã có thì cả lần ghi bị huỷ", ({ Given, When, Then, And }) => {
    let env: Env;
    let attempt: Promise<unknown>;
    Given('một DB đã có bảng "price_observations" với 1 observation', async () => {
      env = newEnv();
      await createTables(env.client);
      await insertObservations([sample], { db: env.db, policy });
    });
    When("ghi 2 observation trong đó 1 dòng trùng với dòng đã có", () => {
      attempt = insertObservations([threeValid[1], sample], { db: env.db, policy });
      attempt.catch(() => {});
    });
    Then("ném lỗi", async () => {
      await expectThrows(() => attempt);
    });
    And('bảng "price_observations" có 1 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(1);
    });
  });

  Scenario("Hai dòng cùng ô và cùng không có tỉnh là trùng", ({ Given, When, Then, And }) => {
    let env: Env;
    let attempt: Promise<unknown>;
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When("ghi 2 observation giống nhau, cùng không có tỉnh", () => {
      const noProvince = { ...sample, province: null };
      attempt = insertObservations([noProvince, { ...noProvince }], { db: env.db, policy });
      attempt.catch(() => {});
    });
    Then("ném lỗi", async () => {
      await expectThrows(() => attempt);
    });
    And('bảng "price_observations" có 0 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(0);
    });
  });

  Scenario('Không có tỉnh và tỉnh "Lâm Đồng" là hai dòng khác nhau', ({ Given, When, Then }) => {
    let env: Env;
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When('ghi 2 observation cùng ô, một không có tỉnh và một tỉnh "Lâm Đồng"', async () => {
      await insertObservations(
        [{ ...sample, province: null }, { ...sample, province: "Lâm Đồng" }],
        { db: env.db, policy }
      );
    });
    Then('bảng "price_observations" có 2 dòng', async () => {
      expect(await count(env.client, "price_observations")).toBe(2);
    });
  });

  Scenario("Chỉ được đổi trạng thái, không sửa số", ({ Given, When, Then, And }) => {
    let env: Env;
    let before: PriceObservation;
    let after: PriceObservation;
    Given('một DB đã có bảng "price_observations" với 1 observation', async () => {
      env = newEnv();
      await createTables(env.client);
      await insertObservations([sample], { db: env.db, policy });
      [before] = await getObservationsByDate("2026-12-01", env.db);
    });
    When('đổi trạng thái thành "rejected" với lý do "lệch 18% so với hôm qua"', async () => {
      await setObservationStatus(before.id, "rejected", "lệch 18% so với hôm qua", env.db);
      [after] = await getObservationsByDate("2026-12-01", env.db);
    });
    Then('status là "rejected" và lý do loại là "lệch 18% so với hôm qua"', () => {
      expect(after.status).toBe("rejected");
      expect(after.rejectReason).toBe("lệch 18% so với hôm qua");
    });
    And("mọi cột còn lại giữ nguyên", () => {
      expect({ ...after, status: before.status, rejectReason: before.rejectReason }).toEqual(before);
    });
  });

  Scenario("Đổi sang used thì xoá lý do loại", ({ Given, When, Then, And }) => {
    let env: Env;
    let before: PriceObservation;
    let after: PriceObservation;
    Given('một DB đã có bảng "price_observations" với 1 observation', async () => {
      env = newEnv();
      await createTables(env.client);
      await insertObservations([sample], { db: env.db, policy });
      [before] = await getObservationsByDate("2026-12-01", env.db);
    });
    When('đổi trạng thái thành "rejected" với lý do "lệch 13% so với trung vị"', async () => {
      await setObservationStatus(before.id, "rejected", "lệch 13% so với trung vị", env.db);
    });
    And('đổi trạng thái thành "used"', async () => {
      await setObservationStatus(before.id, "used", undefined, env.db);
      [after] = await getObservationsByDate("2026-12-01", env.db);
    });
    Then('status là "used" và không có lý do loại', () => {
      expect(after.status).toBe("used");
      expect(after.rejectReason).toBeNull();
    });
    And("mọi cột còn lại giữ nguyên", () => {
      expect({ ...after, status: before.status, rejectReason: before.rejectReason }).toEqual(before);
    });
  });

  ScenarioOutline("Loại mà không có lý do thì báo lỗi", ({ Given, When, Then, And }, variables) => {
    let env: Env;
    let id: number;
    let attempt: Promise<unknown>;
    Given('một DB đã có bảng "price_observations" với 1 observation', async () => {
      env = newEnv();
      await createTables(env.client);
      await insertObservations([sample], { db: env.db, policy });
      [{ id }] = await getObservationsByDate("2026-12-01", env.db);
    });
    When('đổi trạng thái thành "rejected" với lý do <lý do>', () => {
      attempt = setObservationStatus(
        id,
        "rejected",
        parseCell(variables["lý do"]) as string | undefined,
        env.db
      );
      attempt.catch(() => {});
    });
    Then("ném lỗi", async () => {
      await expectThrows(() => attempt);
    });
    And('status vẫn là "pending"', async () => {
      const [row] = await getObservationsByDate("2026-12-01", env.db);
      expect(row.status).toBe("pending");
    });
  });

  Scenario("Module không có hàm sửa giá hay câu gốc", ({ When, Then }) => {
    let fns: string[];
    When('liệt kê các hàm export của "src/db/observations.ts"', () => {
      fns = Object.entries(observationsModule)
        .filter(([, v]) => typeof v === "function")
        .map(([k]) => k)
        .sort();
    });
    Then(
      'chỉ có "getObservationsByDate, insertObservations, resetObservationStatuses, setObservationStatus"',
      () => {
        expect(fns.join(", ")).toBe(
          "getObservationsByDate, insertObservations, resetObservationStatuses, setObservationStatus"
        );
      }
    );
  });

  Scenario("Đưa trạng thái cả ngày về pending khi chạy lại", ({ Given, When, Then, And }) => {
    let env: Env;
    let before: PriceObservation[];
    let reset: number;
    Given(
      'một DB có 5 observation ngày "2026-12-01" và 1 observation ngày "2026-12-02"',
      async () => {
        env = newEnv();
        await createTables(env.client);
        await insertObservations(
          [
            ...threeValid,
            { ...sample, province: "Gia Lai", quoteText: "Gia Lai: Thái A 86.000" },
            { ...sample, grade: "B", priceMinVnd: 66000, priceMaxVnd: 66000, quoteText: "Thái B 66.000" },
            { ...sample, reportDate: "2026-12-02" },
          ],
          { db: env.db, policy }
        );
        before = await getObservationsByDate("2026-12-01", env.db);
        expect(before).toHaveLength(5);
      }
    );
    And(
      '1 dòng ngày "2026-12-01" là "used", 1 dòng là "rejected", dòng ngày "2026-12-02" là "used"',
      async () => {
        await setObservationStatus(before[0].id, "used", undefined, env.db);
        await setObservationStatus(before[1].id, "rejected", "lệch 13% so với trung vị", env.db);
        const [other] = await getObservationsByDate("2026-12-02", env.db);
        await setObservationStatus(other.id, "used", undefined, env.db);
      }
    );
    When('gọi resetObservationStatuses "2026-12-01"', async () => {
      reset = await resetObservationStatuses("2026-12-01", env.db);
    });
    Then("trả về 5", () => {
      expect(reset).toBe(5);
    });
    And(
      'cả 5 dòng ngày "2026-12-01" có status "pending", không có lý do loại, các cột khác không đổi',
      async () => {
        expect(await getObservationsByDate("2026-12-01", env.db)).toEqual(before);
      }
    );
    And('dòng ngày "2026-12-02" vẫn là "used"', async () => {
      const [other] = await getObservationsByDate("2026-12-02", env.db);
      expect(other.status).toBe("used");
    });
  });

  // ----- Xoá dữ liệu cũ -----

  const FIXTURE_STEP =
    "một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters";

  async function fixtureEnv(): Promise<Env> {
    const env = newEnv();
    await createTables(env.client);
    await seedReports(env);
    await insertObservations([sample], { db: env.db, policy });
    return env;
  }

  Scenario("Xoá 7 bảng bản tin, giữ bảng danh mục", ({ Given, When, Then, And }) => {
    let env: Env;
    let refBefore: unknown;
    Given(FIXTURE_STEP, async () => {
      env = await fixtureEnv();
      refBefore = [
        (await env.client.execute("SELECT * FROM growing_districts ORDER BY code")).rows,
        (await env.client.execute("SELECT * FROM cost_parameters ORDER BY region")).rows,
      ];
    });
    When("chạy resetReports có xác nhận", async () => {
      await resetReports({ client: env.client, stagingDir: env.stagingDir, confirm: true });
    });
    Then(
      '7 bảng "daily_reports, china_market_prices, regional_prices_vn, local_supply_outlooks, district_weather_daily, price_forecasts, citations" có 0 dòng',
      async () => {
        const tables =
          "daily_reports, china_market_prices, regional_prices_vn, local_supply_outlooks, district_weather_daily, price_forecasts, citations".split(", ");
        expect([...REPORT_TABLES].sort()).toEqual([...tables].sort());
        for (const t of tables) expect(await count(env.client, t)).toBe(0);
      }
    );
    And("growing_districts và cost_parameters giữ nguyên nội dung", async () => {
      expect([
        (await env.client.execute("SELECT * FROM growing_districts ORDER BY code")).rows,
        (await env.client.execute("SELECT * FROM cost_parameters ORDER BY region")).rows,
      ]).toEqual(refBefore);
    });
    And("price_observations không bị xoá", async () => {
      expect(await count(env.client, "price_observations")).toBe(1);
    });
  });

  Scenario("Không xác nhận thì chỉ báo số dòng", ({ Given, When, Then, And }) => {
    let env: Env;
    let run: ReturnType<typeof runNpm>;
    Given(FIXTURE_STEP, async () => {
      env = await fixtureEnv();
    });
    When('chạy lệnh "db:reset-reports" không có "--confirm"', () => {
      run = runNpm(env, "db:reset-reports");
    });
    Then("lệnh thoát mã 1", () => {
      expect(run.status, run.stderr).toBe(1);
    });
    And('output có dòng "daily_reports: 2 dòng"', () => {
      expect(run.stdout).toContain("daily_reports: 2 dòng");
    });
    And('bảng "daily_reports" vẫn có 2 dòng', async () => {
      expect(await count(env.client, "daily_reports")).toBe(2);
    });
    And("4 file staging bản tin vẫn còn", () => {
      for (const f of STAGING_FILES) expect(fs.existsSync(path.join(env.stagingDir, f))).toBe(true);
    });
  });

  Scenario("Xoá file staging bản tin, không đụng dữ liệu riêng tư", ({ Given, When, Then, And }) => {
    let env: Env;
    Given(FIXTURE_STEP, async () => {
      env = await fixtureEnv();
    });
    When("chạy resetReports có xác nhận", async () => {
      await resetReports({ client: env.client, stagingDir: env.stagingDir, confirm: true });
    });
    Then('thư mục staging chỉ còn ".gitkeep, notes.md"', () => {
      expect(fs.readdirSync(env.stagingDir).sort().join(", ")).toBe(".gitkeep, notes.md");
    });
    And('"private/keep.json" và "community-private.sqlite" vẫn còn', () => {
      expect(fs.existsSync(path.join(env.dataDir, "private", "keep.json"))).toBe(true);
      expect(fs.existsSync(path.join(env.dataDir, "community-private.sqlite"))).toBe(true);
    });
  });

  Scenario("Chạy lại khi DB đã rỗng", ({ Given, When, Then, And }) => {
    let env: Env;
    let last: ResetResult;
    Given(FIXTURE_STEP, async () => {
      env = await fixtureEnv();
    });
    When("chạy resetReports có xác nhận", async () => {
      last = await resetReports({ client: env.client, stagingDir: env.stagingDir, confirm: true });
    });
    And("chạy resetReports có xác nhận", async () => {
      last = await resetReports({ client: env.client, stagingDir: env.stagingDir, confirm: true });
    });
    Then("lần chạy sau báo 0 dòng ở mọi bảng và 0 file staging", () => {
      expect(Object.values(last.counts).every((n) => n === 0)).toBe(true);
      expect(last.stagingFiles).toEqual([]);
    });
  });

  Scenario("Xoá xong thì nén file DB (VACUUM)", ({ Given, When, Then, And }) => {
    let env: Env;
    let sizeBefore: number;
    const dbFile = () => path.join(env.dataDir, "durian.sqlite");
    Given(FIXTURE_STEP, async () => {
      env = await fixtureEnv();
    });
    And("thêm 2000 dòng citations", async () => {
      const filler = "x".repeat(200);
      await env.client.batch(
        Array.from({ length: 2000 }, (_, i) => ({
          sql: "INSERT INTO citations (report_date,source_name,country,tier,category,url,published_date,raw_snippet,summary_vi) VALUES ('2026-11-12',?,'VN',2,'vn_warehouse','https://a.vn','2026-11-12',?,?)",
          args: [`s${i}`, filler, filler],
        })),
        "write"
      );
      sizeBefore = fs.statSync(dbFile()).size;
    });
    When("chạy resetReports có xác nhận", async () => {
      await resetReports({ client: env.client, stagingDir: env.stagingDir, confirm: true });
    });
    Then("file DB nhỏ hơn trước khi xoá", () => {
      expect(fs.statSync(dbFile()).size).toBeLessThan(sizeBefore);
    });
    And("DB không còn trang trống (freelist_count = 0)", async () => {
      const r = await env.client.execute("PRAGMA freelist_count");
      expect(Number(Object.values(r.rows[0])[0])).toBe(0);
    });
  });

  Scenario("Trang chủ và lịch sử không lỗi khi DB rỗng", ({ Given, When, Then, And }) => {
    let results: { dashboard: unknown; history: unknown; dates: unknown };
    Given('một DB đã có bảng "price_observations"', async () => {
      const env = newEnv();
      await createTables(env.client);
    });
    When('gọi các truy vấn của trang "/" và "/lich-su"', async () => {
      const q = await import("@/lib/queries");
      results = {
        dashboard: await q.getLatestMarketDashboardData(),
        history: await q.getMarketHistoryData(),
        dates: await q.getAllReportDates(),
      };
    });
    Then("getLatestMarketDashboardData trả null", () => {
      expect(results.dashboard).toBeNull();
    });
    And("getMarketHistoryData trả null", () => {
      expect(results.history).toBeNull();
    });
    And("getAllReportDates trả danh sách rỗng", () => {
      expect(results.dates).toEqual([]);
    });
  });

  Scenario("intel:verify báo DB rỗng", ({ Given, When, Then, And }) => {
    let env: Env;
    let run: ReturnType<typeof runNpm>;
    Given('một DB đã có bảng "price_observations"', async () => {
      env = newEnv();
      await createTables(env.client);
    });
    When('chạy lệnh "intel:verify"', () => {
      run = runNpm(env, "intel:verify");
    });
    Then("lệnh thoát mã 1", () => {
      expect(run.status, run.stderr).toBe(1);
    });
    And('output có dòng "Chưa có bản tin nào"', () => {
      expect(run.stdout + run.stderr).toContain("Chưa có bản tin nào");
    });
  });

  Scenario("intel:verify báo số observation của ngày mới nhất", ({ Given, When, Then, And }) => {
    let env: Env;
    let run: ReturnType<typeof runNpm>;
    Given('một DB có bản tin ngày "2026-12-01" và 3 observation ngày đó', async () => {
      env = newEnv();
      await createTables(env.client);
      await env.client.execute(
        "INSERT INTO daily_reports VALUES ('2026-12-01',3831,0.4,'x','x',0.4,'x',0.3,'x','x','x','2026-12-01')"
      );
      await insertObservations(threeValid, { db: env.db, policy });
    });
    When('chạy lệnh "intel:verify"', () => {
      run = runNpm(env, "intel:verify");
    });
    Then("lệnh thoát mã 0", () => {
      expect(run.status, run.stderr).toBe(0);
    });
    And('output có dòng "Quan sát giá (price_observations): 3 dòng"', () => {
      expect(run.stdout).toContain("Quan sát giá (price_observations): 3 dòng");
    });
  });
});
