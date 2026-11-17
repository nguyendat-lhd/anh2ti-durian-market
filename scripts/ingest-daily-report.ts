import fs from "fs";
import path from "path";
import { and, desc, eq, isNotNull, lt } from "drizzle-orm";
import { getDb } from "../src/db";
import {
  DEFAULT_COST_PARAMETERS,
  GROWING_DISTRICTS_SEED,
  type GradeCode,
  type RegionCode,
  type SupplyCondition,
  type VarietyCode,
} from "../src/db/constants";
import {
  chinaMarketPrices,
  citations,
  dailyReports,
  districtWeatherDaily,
  localSupplyOutlooks,
  priceForecasts,
  regionalPricesVn,
} from "../src/db/schema";
import { calculateNetbackFairValue } from "../src/lib/engine/netback";
import { calculateRegionalForecastBands } from "../src/lib/engine/forecast";
import {
  DailyIntelPayloadSchema,
  type DailyIntelPayload,
} from "../src/lib/validation/report-schema";
import { initializeDatabaseSchemaAndSeed } from "./init-db";
import type { FundamentalsSnapshot } from "./fetch-fundamentals";

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export async function ingestDailyReport(
  payload: DailyIntelPayload,
  fundamentals: FundamentalsSnapshot
) {
  await initializeDatabaseSchemaAndSeed();
  const db = getDb();

  const reportDate = payload.reportDate;
  const reportMonth = Number(reportDate.split("-")[1]);
  const cnyVndRate = payload.cnyVndRateOverride ?? fundamentals.cnyVndRate;

  // Xóa dữ liệu cũ của cùng ngày (idempotent re-run)
  await db.delete(chinaMarketPrices).where(eq(chinaMarketPrices.reportDate, reportDate));
  await db.delete(regionalPricesVn).where(eq(regionalPricesVn.reportDate, reportDate));
  await db.delete(localSupplyOutlooks).where(eq(localSupplyOutlooks.reportDate, reportDate));
  await db.delete(districtWeatherDaily).where(eq(districtWeatherDaily.reportDate, reportDate));
  await db.delete(priceForecasts).where(eq(priceForecasts.reportDate, reportDate));
  await db.delete(citations).where(eq(citations.reportDate, reportDate));
  await db.delete(dailyReports).where(eq(dailyReports.reportDate, reportDate));

  // 1. Ghi bản tin tổng quan hàng ngày
  await db.insert(dailyReports).values({
    reportDate,
    cnyVndRate,
    borderStatusScore: payload.borderStatusScore,
    borderStatusLabel: payload.borderStatusLabel,
    borderSummary: payload.borderSummary,
    chinaArrivalScore: payload.chinaArrivalScore,
    chinaArrivalSummary: payload.chinaArrivalSummary,
    thaiCompetitionScore: payload.thaiCompetitionScore,
    thaiCompetitionSummary: payload.thaiCompetitionSummary,
    marketHeadline: payload.marketHeadline,
    executiveSummary: payload.executiveSummary,
    publishedAt: new Date().toISOString(),
  });

  // 2. Ghi bảng giá chợ đầu mối Trung Quốc
  for (const cp of payload.chinaPrices) {
    await db.insert(chinaMarketPrices).values({
      reportDate,
      ...cp,
    });
  }

  // 3. Ghi dữ liệu thời tiết 18 huyện trọng điểm + 2 chợ TQ
  for (const w of fundamentals.districts) {
    await db.insert(districtWeatherDaily).values({
      reportDate,
      districtCode: w.districtCode,
      rainPast3dMm: w.rainPast3dMm,
      rainPast7dMm: w.rainPast7dMm,
      rainNext5dMm: w.rainNext5dMm,
      heavyRainDaysNext5d: w.heavyRainDaysNext5d,
      avgHumidityPct: w.avgHumidityPct,
      tempMinC: w.tempMinC,
      tempMaxC: w.tempMaxC,
      weatherSummary: w.weatherSummary,
    });
  }

  // 4. Ghi dữ liệu Optional: dự báo sản lượng cung ứng từng địa phương
  for (const ls of payload.localSupplyOutlooks ?? []) {
    await db.insert(localSupplyOutlooks).values({
      reportDate,
      region: ls.region,
      districtCode: ls.districtCode,
      variety: ls.variety,
      harvestStage: ls.harvestStage,
      supplyCondition: ls.supplyCondition,
      estimatedOutputNote: ls.estimatedOutputNote,
      harvestedPct: ls.harvestedPct,
      notes: ls.notes,
    });
  }

  // Hàm tìm giá tham chiếu chuẩn tại chợ TQ (ưu tiên hàng VN Loại A tại Giang Nam 65% + Gia Hưng 35%)
  const getChinaBenchmarkForVariety = (variety: VarietyCode) => {
    const vnQuotes = payload.chinaPrices.filter(
      (q) => q.originCountry === "VN" && q.variety === variety && q.grade === "A"
    );
    const gz = vnQuotes.find((q) => q.marketCode === "jiangnan_gz");
    const jx = vnQuotes.find((q) => q.marketCode === "jiaxing_zj");

    if (gz && jx) {
      return {
        avgCnyPerKg: Number(
          (gz.priceCnyPerKgAvg * 0.65 + jx.priceCnyPerKgAvg * 0.35).toFixed(2)
        ),
        change3d: Number(
          (gz.change3dCnyPerKg * 0.65 + jx.change3dCnyPerKg * 0.35).toFixed(2)
        ),
      };
    }
    // Không có báo giá loại A riêng (chợ chỉ công bố giá bình quân "mixed"):
    // ưu tiên chợ Gia Hưng vì tách đúng giống + xuất xứ Việt Nam; dòng Giang Nam là dòng gộp Thái/Việt.
    const vnAnyGrade = payload.chinaPrices.filter(
      (q) => q.originCountry === "VN" && q.variety === variety
    );
    const fallback =
      gz ??
      jx ??
      vnQuotes[0] ??
      vnAnyGrade.find((q) => q.marketCode === "jiaxing_zj") ??
      vnAnyGrade[0] ??
      payload.chinaPrices.find((q) => q.variety === variety)!;
    return {
      avgCnyPerKg: fallback.priceCnyPerKgAvg,
      change3d: fallback.change3dCnyPerKg,
    };
  };

  // 5. Tính toán Netback Fair Value & Khung Dự báo 3-5-7 ngày cho từng Vùng x Giống x Loại
  for (const vp of payload.vnRegionalPrices) {
    const region = vp.region as RegionCode;
    const variety = vp.variety as VarietyCode;
    const grade = vp.grade as GradeCode;
    const costParams = DEFAULT_COST_PARAMETERS.find((c) => c.region === region)!;
    const cnBench = getChinaBenchmarkForVariety(variety);

    const netback = calculateNetbackFairValue({
      chinaWholesalePriceCnyPerKg: cnBench.avgCnyPerKg,
      cnyVndRate,
      costParams,
      variety,
      grade,
      isDirectGradeQuote: grade === "A",
      borderStatusScore: payload.borderStatusScore,
    });

    const spreadWarehouseVnd =
      vp.warehousePriceAvg !== null
        ? vp.warehousePriceAvg - netback.fairValueWarehouseVnd
        : null;

    await db.insert(regionalPricesVn).values({
      reportDate,
      region,
      variety,
      grade,
      isInSeason: vp.isInSeason,
      seasonNote: vp.seasonNote,
      warehousePriceMin: vp.warehousePriceMin,
      warehousePriceAvg: vp.warehousePriceAvg,
      warehousePriceMax: vp.warehousePriceMax,
      farmgatePriceMin: vp.farmgatePriceMin,
      farmgatePriceAvg: vp.farmgatePriceAvg,
      farmgatePriceMax: vp.farmgatePriceMax,
      fairValueWarehouseVnd: netback.fairValueWarehouseVnd,
      spreadWarehouseVnd,
      changeVsPrevVnd: vp.changeVsPrevVnd,
      verifiedSourceCount: vp.verifiedSourceCount,
      netbackBreakdownJson: JSON.stringify(netback),
    });

    // Chỉ sinh khung dự báo 3–5–7 ngày cho vùng đang thực sự có hàng & thu thập được giá giao dịch
    if (!vp.isInSeason || vp.warehousePriceAvg === null) {
      continue;
    }

    // Tìm tham số Optional nguồn cung địa phương của vùng này
    const matchingSupply = (payload.localSupplyOutlooks ?? []).find(
      (ls) =>
        ls.region === region &&
        ls.districtCode === null &&
        (ls.variety === null || ls.variety === variety)
    ) ??
      (payload.localSupplyOutlooks ?? []).find((ls) => ls.region === region);

    const regionDistrictSeeds = GROWING_DISTRICTS_SEED.filter(
      (d) => d.region === region
    );
    const regionDistrictWeather = regionDistrictSeeds.map((seed) => {
      const w = fundamentals.districts.find((fw) => fw.districtCode === seed.code);
      return {
        districtCode: seed.code,
        districtName: seed.name,
        regionWeight: seed.regionWeight,
        isActiveHarvestMonth: seed.activeMonths.includes(reportMonth),
        rainPast3dMm: w?.rainPast3dMm ?? 0,
        rainNext5dMm: w?.rainNext5dMm ?? 0,
        heavyRainDaysNext5d: w?.heavyRainDaysNext5d ?? 0,
        avgHumidityPct: w?.avgHumidityPct ?? 78,
      };
    });

    // Mức chênh lệch Hòa vốn − Giá kho "bình thường" = trung vị tối đa 7 kỳ trước của cùng vùng/giống/loại
    const priorSpreads = await db
      .select({ spread: regionalPricesVn.spreadWarehouseVnd })
      .from(regionalPricesVn)
      .where(
        and(
          eq(regionalPricesVn.region, region),
          eq(regionalPricesVn.variety, variety),
          eq(regionalPricesVn.grade, grade),
          lt(regionalPricesVn.reportDate, reportDate),
          isNotNull(regionalPricesVn.spreadWarehouseVnd)
        )
      )
      .orderBy(desc(regionalPricesVn.reportDate))
      .limit(7);
    const netbackNormalGapVnd = median(priorSpreads.map((r) => -(r.spread as number)));

    const bands = calculateRegionalForecastBands({
      reportDate,
      grade,
      currentWarehouseAvgVnd: vp.warehousePriceAvg,
      fairValueWarehouseVnd: netback.fairValueWarehouseVnd,
      netbackNormalGapVnd,
      china3dChangeCnyPerKg: cnBench.change3d,
      chinaAvgCnyPerKg: cnBench.avgCnyPerKg,
      cnyVndRate,
      borderStatusScore: payload.borderStatusScore,
      chinaArrivalScore: payload.chinaArrivalScore,
      thaiCompetitionScore: payload.thaiCompetitionScore,
      localSupplyCondition:
        (matchingSupply?.supplyCondition as SupplyCondition | undefined) ?? null,
      localSupplyNote: matchingSupply?.estimatedOutputNote ?? matchingSupply?.notes ?? null,
      districtWeather: regionDistrictWeather,
    });

    for (const b of bands) {
      await db.insert(priceForecasts).values({
        reportDate,
        region,
        variety,
        grade,
        horizonDays: b.horizonDays,
        targetDate: b.targetDate,
        lowVnd: b.lowVnd,
        baseVnd: b.baseVnd,
        highVnd: b.highVnd,
        driversJson: JSON.stringify(b.drivers),
      });
    }
  }

  // 6. Ghi danh sách nguồn dẫn gốc ( bao gồm cả nguồn Thời tiết & Tỷ giá tự động )
  for (const cit of payload.citations) {
    await db.insert(citations).values({
      reportDate,
      ...cit,
    });
  }
}

async function cli() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error("Cách dùng: npm run intel:ingest -- data/staging/report-YYYY-MM-DD.json");
    process.exit(1);
  }
  const absInputPath = path.resolve(process.cwd(), inputPath);
  const rawJson = JSON.parse(fs.readFileSync(absInputPath, "utf-8"));
  const parsed = DailyIntelPayloadSchema.parse(rawJson);

  const fundamentalsPath = path.join(
    process.cwd(),
    "data",
    "staging",
    `fundamentals-${parsed.reportDate}.json`
  );
  if (!fs.existsSync(fundamentalsPath)) {
    throw new Error(
      `Chưa có dữ liệu thời tiết 18 huyện tại ${fundamentalsPath}. Hãy chạy 'npm run intel:fundamentals -- ${parsed.reportDate}' trước!`
    );
  }
  const fundamentals = JSON.parse(
    fs.readFileSync(fundamentalsPath, "utf-8")
  ) as FundamentalsSnapshot;

  await ingestDailyReport(parsed, fundamentals);
  console.log(
    `✅ Đã tính toán Netback + Khung dự báo 3–5–7 ngày và ghi bản tin ${parsed.reportDate} vào data/durian.sqlite thành công!`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  cli().catch((err) => {
    console.error("❌ Lỗi nạp bản tin vào SQLite:", err);
    process.exit(1);
  });
}

