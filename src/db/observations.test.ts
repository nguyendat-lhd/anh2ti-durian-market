import fs from "fs";
import os from "os";
import path from "path";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTables } from "../../scripts/init-db";
import * as schema from "./schema";
import {
  getObservationsByDate,
  insertObservations,
  resetObservationStatuses,
  setObservationStatus,
  type Db,
} from "./observations";
import * as observationsModule from "./observations";
import type { PriceObservationInput } from "@/lib/validation/observation-schema";
import type { Policy } from "@/lib/policy";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "obs-test-"));
afterAll(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

let counter = 0;
function openDb(file?: string): { client: Client; db: Db } {
  const p = file ?? path.join(tmpDir, `db-${counter++}.sqlite`);
  const client = createClient({ url: `file:${p}` });
  return { client, db: drizzle(client, { schema }) };
}

const policy: Policy = {
  sourceFamilies: {
    banggianongsan: ["banggianongsan", "giasaurieng_biz", "thuongtruong"],
    doanhnghiephoinhap: ["doanhnghiephoinhap"],
  },
};

const base: PriceObservationInput = {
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

const three: PriceObservationInput[] = [
  base,
  { ...base, province: "Lâm Đồng", priceMinVnd: 78000, priceMaxVnd: 78000, quoteText: "Lâm Đồng: Thái A 78.000 đồng/kg" },
  {
    ...base,
    source: "doanhnghiephoinhap",
    region: "mien_tay",
    province: null,
    priceMinVnd: 90000,
    priceMaxVnd: 100000,
    quoteText: "Tây Nam Bộ: Thái A 90.000 – 100.000",
    sourceUrl: "https://doanhnghiephoinhap.vn/abc.html",
  },
];

async function countRows(client: Client, table: string): Promise<number> {
  const r = await client.execute(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(r.rows[0].n);
}

describe("AC1 — bảng price_observations", () => {
  it("tạo đủ cột, index ngày và unique index; chạy lần 2 không mất dòng", async () => {
    const { client, db } = openDb();
    await createTables(client);

    const cols = (await client.execute("PRAGMA table_info(price_observations)")).rows.map(
      (r) => String(r.name)
    );
    expect(cols).toEqual([
      "id", "report_date", "source", "source_family", "region", "province", "variety",
      "grade", "price_basis", "price_min_vnd", "price_max_vnd", "quote_text", "source_url",
      "method", "status", "reject_reason", "created_at",
    ]);

    const indexes = (await client.execute("PRAGMA index_list(price_observations)")).rows;
    const byName = new Map(indexes.map((r) => [String(r.name), Number(r.unique)]));
    expect(byName.get("idx_observations_date")).toBe(0);
    expect(byName.get("uq_observations_cell")).toBe(1);

    await insertObservations(three, { db, policy });
    await createTables(client);
    expect(await countRows(client, "price_observations")).toBe(3);
  });
});

describe("AC2 — DB thật giữ nguyên 9 bảng cũ", () => {
  it("chạy createTables trên bản sao data/durian.sqlite", async () => {
    const copy = path.join(tmpDir, "copy.sqlite");
    fs.copyFileSync(path.join(process.cwd(), "data", "durian.sqlite"), copy);
    const { client } = openDb(copy);
    const oldTables = [
      "growing_districts", "cost_parameters", "daily_reports", "china_market_prices",
      "regional_prices_vn", "local_supply_outlooks", "district_weather_daily",
      "price_forecasts", "citations",
    ];
    const snapshot = async () =>
      Promise.all(
        oldTables.map(async (t) => ({
          t,
          n: await countRows(client, t),
          cols: (await client.execute(`PRAGMA table_info(${t})`)).rows.map((r) => String(r.name)),
        }))
      );

    const before = await snapshot();
    await createTables(client);
    const after = await snapshot();

    expect(after).toEqual(before);
    const tables = (
      await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='price_observations'")
    ).rows;
    expect(tables).toHaveLength(1);
  });
});

describe("ghi và đọc observation", () => {
  let client: Client;
  let db: Db;
  beforeEach(async () => {
    ({ client, db } = openDb());
    await createTables(client);
  });

  it("AC9 — ghi 3 dòng, đọc lại đủ 3, pending, có họ nguồn", async () => {
    expect(await insertObservations(three, { db, policy })).toBe(3);
    const rows = await getObservationsByDate("2026-12-01", db);
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.status).toBe("pending");
      expect(r.rejectReason).toBeNull();
      expect(r.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
    const families = Object.fromEntries(rows.map((r) => [`${r.source}|${r.province}`, r.sourceFamily]));
    expect(families["thuongtruong|Đắk Lắk"]).toBe("banggianongsan");
    expect(families["doanhnghiephoinhap|null"]).toBe("doanhnghiephoinhap");
  });

  it("AC7 — nguồn chưa khai báo: ném lỗi, không ghi dòng nào", async () => {
    await expect(
      insertObservations([base, { ...base, source: "vietnambiz", province: "Gia Lai" }], { db, policy })
    ).rejects.toThrow("nguồn chưa khai báo: vietnambiz");
    expect(await countRows(client, "price_observations")).toBe(0);
  });

  it("dòng không hợp lệ: ném lỗi, không ghi dòng nào", async () => {
    await expect(
      insertObservations([base, { ...base, province: "Gia Lai", priceMinVnd: 0 }], { db, policy })
    ).rejects.toThrow();
    expect(await countRows(client, "price_observations")).toBe(0);
  });

  it("AC10 — trùng khoá trong cùng lô: rollback cả lô", async () => {
    await expect(insertObservations([three[1], base, base], { db, policy })).rejects.toThrow();
    expect(await countRows(client, "price_observations")).toBe(0);
  });

  it("AC10 — trùng với dòng đã có trong DB: rollback cả lô", async () => {
    await insertObservations([base], { db, policy });
    await expect(insertObservations([three[1], base], { db, policy })).rejects.toThrow();
    expect(await countRows(client, "price_observations")).toBe(1);
  });

  it("AC10 — hai dòng cùng ô province null là trùng", async () => {
    const a = { ...base, province: null };
    await expect(insertObservations([a, { ...a }], { db, policy })).rejects.toThrow();
    expect(await countRows(client, "price_observations")).toBe(0);
  });

  it("AC10 — province null và 'Lâm Đồng' không trùng", async () => {
    const n = await insertObservations(
      [{ ...base, province: null }, { ...base, province: "Lâm Đồng" }],
      { db, policy }
    );
    expect(n).toBe(2);
  });

  it("insertObservations([]) trả 0", async () => {
    expect(await insertObservations([], { db, policy })).toBe(0);
  });

  it("getObservationsByDate ngày không có dữ liệu → []", async () => {
    expect(await getObservationsByDate("2026-01-01", db)).toEqual([]);
  });

  it("AC11 — setObservationStatus chỉ đổi status/reject_reason", async () => {
    await insertObservations([base], { db, policy });
    const [before] = await getObservationsByDate("2026-12-01", db);

    await setObservationStatus(before.id, "rejected", "lệch 18% so với hôm qua", db);
    const [after] = await getObservationsByDate("2026-12-01", db);
    expect(after).toEqual({ ...before, status: "rejected", rejectReason: "lệch 18% so với hôm qua" });

    await setObservationStatus(before.id, "used", undefined, db);
    const [used] = await getObservationsByDate("2026-12-01", db);
    expect(used).toEqual({ ...before, status: "used", rejectReason: null });
  });

  it("AC11 — rejected thiếu lý do thì ném lỗi", async () => {
    await insertObservations([base], { db, policy });
    const [row] = await getObservationsByDate("2026-12-01", db);
    await expect(setObservationStatus(row.id, "rejected", "", db)).rejects.toThrow();
    await expect(setObservationStatus(row.id, "rejected", "   ", db)).rejects.toThrow();
    await expect(setObservationStatus(row.id, "rejected", undefined, db)).rejects.toThrow();
    const [same] = await getObservationsByDate("2026-12-01", db);
    expect(same.status).toBe("pending");
  });

  it("setObservationStatus với id không tồn tại thì ném lỗi", async () => {
    await expect(setObservationStatus(9999, "used", undefined, db)).rejects.toThrow();
  });

  it("AC11 — module chỉ export các hàm đã khai báo", () => {
    const fns = Object.entries(observationsModule)
      .filter(([, v]) => typeof v === "function")
      .map(([k]) => k)
      .sort();
    expect(fns).toEqual([
      "getObservationsByDate",
      "insertObservations",
      "resetObservationStatuses",
      "setObservationStatus",
    ]);
  });

  it("AC12 — resetObservationStatuses đưa cả ngày về pending", async () => {
    const five: PriceObservationInput[] = [
      ...three,
      { ...base, province: "Gia Lai", quoteText: "Gia Lai: Thái A 86.000" },
      { ...base, grade: "B", priceMinVnd: 66000, priceMaxVnd: 66000, quoteText: "Thái B 66.000" },
    ];
    await insertObservations(five, { db, policy });
    await insertObservations([{ ...base, reportDate: "2026-12-02" }], { db, policy });
    const rows = await getObservationsByDate("2026-12-01", db);
    await setObservationStatus(rows[0].id, "used", undefined, db);
    await setObservationStatus(rows[1].id, "rejected", "lệch 13% so với trung vị", db);
    const otherDay = (await getObservationsByDate("2026-12-02", db))[0];
    await setObservationStatus(otherDay.id, "used", undefined, db);

    expect(await resetObservationStatuses("2026-12-01", db)).toBe(5);

    const after = await getObservationsByDate("2026-12-01", db);
    expect(after).toEqual(rows.map((r) => ({ ...r, status: "pending", rejectReason: null })));
    expect((await getObservationsByDate("2026-12-02", db))[0].status).toBe("used");
  });
});
