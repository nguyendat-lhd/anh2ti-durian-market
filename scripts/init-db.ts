import fs from "fs";
import path from "path";
import type { Client } from "@libsql/client";
import { getDb, getLibsqlClient } from "../src/db";
import {
  DEFAULT_COST_PARAMETERS,
  GROWING_DISTRICTS_SEED,
} from "../src/db/constants";
import { costParameters, growingDistricts } from "../src/db/schema";

export async function initializeDatabaseSchemaAndSeed() {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  await createTables(getLibsqlClient());
  await seedReferenceTables();
}

/** Tạo mọi bảng và index nếu chưa có. Không đụng dữ liệu sẵn có. */
export async function createTables(client: Client) {
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS growing_districts (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      province TEXT NOT NULL,
      country TEXT NOT NULL,
      region TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      acreage_ha INTEGER NOT NULL DEFAULT 0,
      annual_tons_est INTEGER NOT NULL DEFAULT 0,
      region_weight REAL NOT NULL DEFAULT 0,
      active_months_json TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS cost_parameters (
      region TEXT PRIMARY KEY,
      net_fruit_kg_per_cont INTEGER NOT NULL,
      packing_and_lab_vnd_per_kg INTEGER NOT NULL,
      vn_domestic_truck_vnd_per_kg INTEGER NOT NULL,
      border_and_cn_truck_vnd_per_kg INTEGER NOT NULL,
      cn_import_vat_rate REAL NOT NULL,
      cif_declared_ratio REAL NOT NULL,
      market_entry_fee_vnd_per_kg INTEGER NOT NULL,
      stall_commission_rate REAL NOT NULL,
      shrinkage_and_spoilage_rate REAL NOT NULL,
      warehouse_margin_vnd_per_kg INTEGER NOT NULL,
      farm_to_warehouse_diff_vnd_per_kg INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      report_date TEXT PRIMARY KEY,
      cny_vnd_rate REAL NOT NULL,
      border_status_score REAL NOT NULL,
      border_status_label TEXT NOT NULL,
      border_summary TEXT NOT NULL,
      china_arrival_score REAL NOT NULL,
      china_arrival_summary TEXT NOT NULL,
      thai_competition_score REAL NOT NULL,
      thai_competition_summary TEXT NOT NULL,
      market_headline TEXT NOT NULL,
      executive_summary TEXT NOT NULL,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS china_market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      market_code TEXT NOT NULL,
      market_name TEXT NOT NULL,
      origin_country TEXT NOT NULL,
      variety TEXT NOT NULL,
      grade TEXT NOT NULL,
      raw_quote_text TEXT NOT NULL,
      price_cny_per_kg_min REAL NOT NULL,
      price_cny_per_kg_avg REAL NOT NULL,
      price_cny_per_kg_max REAL NOT NULL,
      change_3d_cny_per_kg REAL NOT NULL DEFAULT 0,
      quality_and_movement_note TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_china_prices_date ON china_market_prices(report_date);

    CREATE TABLE IF NOT EXISTS regional_prices_vn (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      region TEXT NOT NULL,
      variety TEXT NOT NULL,
      grade TEXT NOT NULL,
      is_in_season INTEGER NOT NULL DEFAULT 1,
      season_note TEXT NOT NULL DEFAULT '',
      warehouse_price_min INTEGER,
      warehouse_price_avg INTEGER,
      warehouse_price_max INTEGER,
      farmgate_price_min INTEGER,
      farmgate_price_avg INTEGER,
      farmgate_price_max INTEGER,
      fair_value_warehouse_vnd INTEGER NOT NULL,
      spread_warehouse_vnd INTEGER,
      change_vs_prev_vnd INTEGER NOT NULL DEFAULT 0,
      verified_source_count INTEGER NOT NULL DEFAULT 3,
      netback_breakdown_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vn_prices_date ON regional_prices_vn(report_date);

    CREATE TABLE IF NOT EXISTS local_supply_outlooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      region TEXT NOT NULL,
      district_code TEXT,
      variety TEXT,
      harvest_stage TEXT NOT NULL,
      supply_condition TEXT NOT NULL,
      estimated_output_note TEXT,
      harvested_pct REAL,
      notes TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_supply_date ON local_supply_outlooks(report_date);

    CREATE TABLE IF NOT EXISTS district_weather_daily (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      district_code TEXT NOT NULL,
      rain_past_3d_mm REAL NOT NULL,
      rain_past_7d_mm REAL NOT NULL,
      rain_next_5d_mm REAL NOT NULL,
      heavy_rain_days_next_5d INTEGER NOT NULL,
      avg_humidity_pct REAL NOT NULL,
      temp_min_c REAL NOT NULL,
      temp_max_c REAL NOT NULL,
      weather_summary TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_weather_date ON district_weather_daily(report_date);

    CREATE TABLE IF NOT EXISTS price_forecasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      region TEXT NOT NULL,
      variety TEXT NOT NULL,
      grade TEXT NOT NULL,
      horizon_days INTEGER NOT NULL,
      target_date TEXT NOT NULL,
      low_vnd INTEGER NOT NULL,
      base_vnd INTEGER NOT NULL,
      high_vnd INTEGER NOT NULL,
      drivers_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_forecasts_date ON price_forecasts(report_date);

    CREATE TABLE IF NOT EXISTS citations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      source_name TEXT NOT NULL,
      country TEXT NOT NULL,
      tier INTEGER NOT NULL,
      category TEXT NOT NULL,
      url TEXT NOT NULL,
      published_date TEXT NOT NULL,
      raw_snippet TEXT NOT NULL,
      summary_vi TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_citations_date ON citations(report_date);

    CREATE TABLE IF NOT EXISTS price_observations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      source TEXT NOT NULL,
      source_family TEXT NOT NULL,
      region TEXT NOT NULL,
      province TEXT,
      variety TEXT NOT NULL,
      grade TEXT NOT NULL,
      price_basis TEXT NOT NULL,
      price_min_vnd INTEGER NOT NULL,
      price_max_vnd INTEGER NOT NULL,
      quote_text TEXT NOT NULL,
      source_url TEXT NOT NULL,
      method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      reject_reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_observations_date ON price_observations(report_date);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_observations_cell ON price_observations(
      report_date, source, region, COALESCE(province, ''), variety, grade, price_basis, method
    );
  `);
}

async function seedReferenceTables() {
  const db = getDb();
  const nowIso = new Date().toISOString();

  for (const dist of GROWING_DISTRICTS_SEED) {
    await db
      .insert(growingDistricts)
      .values({
        code: dist.code,
        name: dist.name,
        province: dist.province,
        country: dist.country,
        region: dist.region,
        lat: dist.lat,
        lon: dist.lon,
        acreageHa: dist.acreageHa,
        annualTonsEst: dist.annualTonsEst,
        regionWeight: dist.regionWeight,
        activeMonthsJson: JSON.stringify(dist.activeMonths),
        notes: dist.notes,
      })
      .onConflictDoUpdate({
        target: growingDistricts.code,
        set: {
          name: dist.name,
          province: dist.province,
          lat: dist.lat,
          lon: dist.lon,
          acreageHa: dist.acreageHa,
          annualTonsEst: dist.annualTonsEst,
          regionWeight: dist.regionWeight,
          activeMonthsJson: JSON.stringify(dist.activeMonths),
          notes: dist.notes,
        },
      });
  }

  for (const cost of DEFAULT_COST_PARAMETERS) {
    await db
      .insert(costParameters)
      .values({
        ...cost,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: costParameters.region,
        set: {
          ...cost,
          updatedAt: nowIso,
        },
      });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  initializeDatabaseSchemaAndSeed()
    .then(() => {
      console.log(
        "✅ Đã khởi tạo SQLite (10 bảng) và nạp danh mục 18 huyện trồng + 2 chợ TQ + cấu hình chi phí 3 vùng."
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Lỗi khởi tạo DB:", err);
      process.exit(1);
    });
}

