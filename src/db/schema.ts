import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/**
 * 1. Danh mục 18 huyện trồng sầu riêng trọng điểm VN + 2 chợ đầu mối TQ
 */
export const growingDistricts = sqliteTable("growing_districts", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  province: text("province").notNull(),
  country: text("country").notNull(), // 'VN' | 'CN'
  region: text("region").notNull(), // 'mien_tay' | 'mien_dong' | 'tay_nguyen' | 'china_hub'
  lat: real("lat").notNull(),
  lon: real("lon").notNull(),
  acreageHa: integer("acreage_ha").notNull().default(0),
  annualTonsEst: integer("annual_tons_est").notNull().default(0),
  regionWeight: real("region_weight").notNull().default(0),
  activeMonthsJson: text("active_months_json").notNull(), // JSON number[]
  notes: text("notes").notNull().default(""),
});

/**
 * 2. Tham số chi phí chuẩn cho 1 container lạnh 40RF theo từng khu vực
 */
export const costParameters = sqliteTable("cost_parameters", {
  region: text("region").primaryKey(), // 'mien_tay' | 'mien_dong' | 'tay_nguyen'
  netFruitKgPerCont: integer("net_fruit_kg_per_cont").notNull(),
  packingAndLabVndPerKg: integer("packing_and_lab_vnd_per_kg").notNull(),
  vnDomesticTruckVndPerKg: integer("vn_domestic_truck_vnd_per_kg").notNull(),
  borderAndCnTruckVndPerKg: integer("border_and_cn_truck_vnd_per_kg").notNull(),
  cnImportVatRate: real("cn_import_vat_rate").notNull(),
  cifDeclaredRatio: real("cif_declared_ratio").notNull(),
  marketEntryFeeVndPerKg: integer("market_entry_fee_vnd_per_kg").notNull(),
  stallCommissionRate: real("stall_commission_rate").notNull(),
  shrinkageAndSpoilageRate: real("shrinkage_and_spoilage_rate").notNull(),
  warehouseMarginVndPerKg: integer("warehouse_margin_vnd_per_kg").notNull(),
  farmToWarehouseDiffVndPerKg: integer("farm_to_warehouse_diff_vnd_per_kg").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/**
 * 3. Bản tin tổng hợp thị trường hàng ngày (1 bản tin / ngày)
 */
export const dailyReports = sqliteTable("daily_reports", {
  reportDate: text("report_date").primaryKey(), // YYYY-MM-DD
  cnyVndRate: real("cny_vnd_rate").notNull(),
  borderStatusScore: real("border_status_score").notNull(), // -2.0 .. +1.0
  borderStatusLabel: text("border_status_label").notNull(),
  borderSummary: text("border_summary").notNull(),
  chinaArrivalScore: real("china_arrival_score").notNull(), // -2.0 .. +1.0
  chinaArrivalSummary: text("china_arrival_summary").notNull(),
  thaiCompetitionScore: real("thai_competition_score").notNull(), // -2.0 .. +1.0
  thaiCompetitionSummary: text("thai_competition_summary").notNull(),
  marketHeadline: text("market_headline").notNull(),
  executiveSummary: text("executive_summary").notNull(),
  publishedAt: text("published_at").notNull(),
});

/**
 * 4. Giá bán sỉ tại các chợ đầu mối Trung Quốc (Giang Nam, Gia Hưng, Tân Phát Địa...)
 */
export const chinaMarketPrices = sqliteTable("china_market_prices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  marketCode: text("market_code").notNull(), // 'jiangnan_gz' | 'jiaxing_zj' | 'xinfadi_bj'
  marketName: text("market_name").notNull(),
  originCountry: text("origin_country").notNull(), // 'VN' | 'TH' | 'MY'
  variety: text("variety").notNull(), // 'monthong' | 'ri6' | 'musang_king'
  grade: text("grade").notNull(), // 'A' | 'B' | 'mixed'
  rawQuoteText: text("raw_quote_text").notNull(), // VD: "17.5 - 19.5 元/斤 (650-720 元/箱 17.5kg)"
  priceCnyPerKgMin: real("price_cny_per_kg_min").notNull(),
  priceCnyPerKgAvg: real("price_cny_per_kg_avg").notNull(),
  priceCnyPerKgMax: real("price_cny_per_kg_max").notNull(),
  change3dCnyPerKg: real("change_3d_cny_per_kg").notNull().default(0),
  qualityAndMovementNote: text("quality_and_movement_note").notNull().default(""),
});

/**
 * 5. Giá thu mua tại kho & vườn 3 khu vực Việt Nam + Giá hòa vốn Netback (Fair Value)
 */
export const regionalPricesVn = sqliteTable("regional_prices_vn", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  region: text("region").notNull(), // 'mien_tay' | 'mien_dong' | 'tay_nguyen'
  variety: text("variety").notNull(), // 'monthong' | 'ri6'
  grade: text("grade").notNull(), // 'A' | 'B' | 'C_kem'
  isInSeason: integer("is_in_season", { mode: "boolean" }).notNull().default(true),
  seasonNote: text("season_note").notNull().default(""),
  warehousePriceMin: integer("warehouse_price_min"), // VND/kg (nullable nếu vùng nghỉ vụ hoàn toàn)
  warehousePriceAvg: integer("warehouse_price_avg"),
  warehousePriceMax: integer("warehouse_price_max"),
  farmgatePriceMin: integer("farmgate_price_min"),
  farmgatePriceAvg: integer("farmgate_price_avg"),
  farmgatePriceMax: integer("farmgate_price_max"),
  fairValueWarehouseVnd: integer("fair_value_warehouse_vnd").notNull(),
  spreadWarehouseVnd: integer("spread_warehouse_vnd"), // warehousePriceAvg - fairValueWarehouseVnd
  changeVsPrevVnd: integer("change_vs_prev_vnd").notNull().default(0),
  verifiedSourceCount: integer("verified_source_count").notNull().default(3),
  netbackBreakdownJson: text("netback_breakdown_json").notNull(), // Chi tiết từng bước trừ chi phí
});

/**
 * 6. Dự báo sản lượng cung ứng của từng địa phương (Tham số Optional)
 */
export const localSupplyOutlooks = sqliteTable("local_supply_outlooks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  region: text("region").notNull(), // 'mien_tay' | 'mien_dong' | 'tay_nguyen'
  districtCode: text("district_code"), // Nullable nếu áp dụng chung cho toàn vùng
  variety: text("variety"), // Nullable nếu áp dụng chung cho cả Monthong & Ri6
  harvestStage: text("harvest_stage").notNull(), // 'off_season' | 'early_harvest' | 'peak_harvest' | 'tail_harvest'
  supplyCondition: text("supply_condition").notNull(), // 'scarce' | 'tight' | 'normal' | 'abundant' | 'glut'
  estimatedOutputNote: text("estimated_output_note"), // VD: "Ước còn ~12% diện tích cuối vụ vùng cao Lâm Đồng"
  harvestedPct: real("harvested_pct"), // 0..100 (optional)
  notes: text("notes").notNull().default(""),
});

/**
 * 7. Thời tiết thực tế & dự báo của 18 huyện trồng trọng điểm + 2 chợ TQ
 */
export const districtWeatherDaily = sqliteTable("district_weather_daily", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  districtCode: text("district_code").notNull(),
  rainPast3dMm: real("rain_past_3d_mm").notNull(),
  rainPast7dMm: real("rain_past_7d_mm").notNull(),
  rainNext5dMm: real("rain_next_5d_mm").notNull(),
  heavyRainDaysNext5d: integer("heavy_rain_days_next_5d").notNull(),
  avgHumidityPct: real("avg_humidity_pct").notNull(),
  tempMinC: real("temp_min_c").notNull(),
  tempMaxC: real("temp_max_c").notNull(),
  weatherSummary: text("weather_summary").notNull().default(""),
});

/**
 * 8. Khung dự báo giá khách quan 3 – 5 – 7 ngày tới (Tuyệt đối KHÔNG lưu khuyến nghị mua/bán)
 */
export const priceForecasts = sqliteTable("price_forecasts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  region: text("region").notNull(),
  variety: text("variety").notNull(),
  grade: text("grade").notNull(),
  horizonDays: integer("horizon_days").notNull(), // 3 | 5 | 7
  targetDate: text("target_date").notNull(), // YYYY-MM-DD
  lowVnd: integer("low_vnd").notNull(),
  baseVnd: integer("base_vnd").notNull(),
  highVnd: integer("high_vnd").notNull(),
  driversJson: text("drivers_json").notNull(), // Đóng góp toán học của 5 nhóm yếu tố
});

/**
 * 9. Kho lưu trữ bằng chứng & nguồn dẫn gốc (Trung Quốc – Thái Lan – Việt Nam – Khí tượng)
 */
export const citations = sqliteTable("citations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(),
  sourceName: text("source_name").notNull(),
  country: text("country").notNull(), // 'CN' | 'VN' | 'TH' | 'GLOBAL'
  tier: integer("tier").notNull(), // 1 | 2 | 3
  category: text("category").notNull(), // 'china_wholesale' | 'border_gacc' | 'competitor_th' | 'vn_warehouse' | 'local_supply' | 'weather_fx'
  url: text("url").notNull(),
  publishedDate: text("published_date").notNull(),
  rawSnippet: text("raw_snippet").notNull(),
  summaryVi: text("summary_vi").notNull(),
});

/**
 * 10. Đánh giá chất lượng bản tin từ người dùng thực địa (Nhà vườn / Thương lái / Người mua)
 */
export const reportFeedback = sqliteTable("report_feedback", {
  id: text("id").primaryKey(), // UUID
  reportDate: text("report_date").notNull(), // YYYY-MM-DD
  rating: text("rating").notNull(), // 'accurate' | 'slight_diff' | 'inaccurate'
  region: text("region"), // 'mien_tay' | 'mien_dong' | 'tay_nguyen' | null
  userRole: text("user_role"), // 'farmer' | 'trader' | 'buyer' | null
  tagsJson: text("tags_json").notNull().default("[]"), // JSON string[]
  note: text("note").notNull().default(""), // Ghi chú nhanh giá thực tế địa phương
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/**
 * 11. Đăng ký nhận bản tin giá sầu riêng mỗi sáng qua Zalo hoặc Email
 */
export const alertSubscriptions = sqliteTable("alert_subscriptions", {
  id: text("id").primaryKey(), // Deterministic hash của channel:normalizedContact
  channel: text("channel").notNull(), // 'zalo' | 'email'
  contactValue: text("contact_value").notNull(), // SĐT chuẩn hoá 0xxxxxxxxx hoặc email lowercase
  regionsJson: text("regions_json").notNull().default("[]"), // JSON RegionCode[] (rỗng = tất cả vùng)
  userRole: text("user_role"), // 'farmer' | 'trader' | 'buyer' | null
  sourceDate: text("source_date").notNull().default(""),
  status: text("status").notNull().default("active"), // 'active' | 'unsubscribed'
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});



/**
 * 12. Quan sát giá: mỗi con số thu được từ một nguồn là một dòng, kèm câu gốc và URL.
 * Bất biến sau khi ghi — chỉ `status` / `reject_reason` được đổi (src/db/observations.ts).
 * Unique index biểu thức (COALESCE(province,'')) khai báo bằng SQL thô trong scripts/init-db.ts.
 */
export const priceObservations = sqliteTable("price_observations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reportDate: text("report_date").notNull(), // YYYY-MM-DD, giờ VN
  source: text("source").notNull(),
  sourceFamily: text("source_family").notNull(),
  region: text("region").notNull(), // 'mien_tay' | 'mien_dong' | 'tay_nguyen'
  province: text("province"),
  variety: text("variety").notNull(), // 'monthong' | 'ri6'
  grade: text("grade").notNull(), // 'A' | 'B' | 'C_kem'
  priceBasis: text("price_basis").notNull(), // 'warehouse' | 'farmgate'
  priceMinVnd: integer("price_min_vnd").notNull(),
  priceMaxVnd: integer("price_max_vnd").notNull(),
  quoteText: text("quote_text").notNull(),
  sourceUrl: text("source_url").notNull(),
  method: text("method").notNull(), // 'script' | 'agent' | 'agent_fallback'
  status: text("status").notNull().default("pending"), // 'pending' | 'used' | 'rejected'
  rejectReason: text("reject_reason"),
  createdAt: text("created_at").notNull(),
});

export type PriceObservation = typeof priceObservations.$inferSelect;
