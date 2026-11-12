import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import type { GradeCode, RegionCode, VarietyCode } from "@/db/constants";
import {
  chinaMarketPrices,
  citations,
  costParameters,
  dailyReports,
  districtWeatherDaily,
  growingDistricts,
  localSupplyOutlooks,
  priceForecasts,
  regionalPricesVn,
} from "@/db/schema";
import type { NetbackBreakdown } from "@/lib/engine/netback";
import type { ForecastDriverDetail } from "@/lib/engine/forecast";
import {
  partitionRegionsByAvailability,
  type InactiveRegionInfo,
} from "@/lib/region-availability";

export interface EnrichedRegionalPrice {
  id: number;
  reportDate: string;
  region: RegionCode;
  variety: VarietyCode;
  grade: GradeCode;
  isInSeason: boolean;
  seasonNote: string;
  warehousePriceMin: number | null;
  warehousePriceAvg: number | null;
  warehousePriceMax: number | null;
  farmgatePriceMin: number | null;
  farmgatePriceAvg: number | null;
  farmgatePriceMax: number | null;
  fairValueWarehouseVnd: number;
  spreadWarehouseVnd: number | null;
  changeVsPrevVnd: number;
  verifiedSourceCount: number;
  netback: NetbackBreakdown;
}

export interface EnrichedForecastBand {
  region: RegionCode;
  variety: VarietyCode;
  grade: GradeCode;
  horizonDays: 3 | 5 | 7;
  targetDate: string;
  lowVnd: number;
  baseVnd: number;
  highVnd: number;
  drivers: ForecastDriverDetail[];
}

export interface EnrichedDistrictWeather {
  code: string;
  name: string;
  province: string;
  country: "VN" | "CN";
  region: string;
  acreageHa: number;
  annualTonsEst: number;
  regionWeight: number;
  activeMonths: number[];
  isActiveNow: boolean;
  notes: string;
  rainPast3dMm: number;
  rainPast7dMm: number;
  rainNext5dMm: number;
  heavyRainDaysNext5d: number;
  avgHumidityPct: number;
  tempMinC: number;
  tempMaxC: number;
  weatherSummary: string;
}

export interface HistoricalPricePoint {
  reportDate: string;
  region: RegionCode;
  variety: VarietyCode;
  grade: GradeCode;
  warehousePriceMin: number | null;
  warehousePriceAvg: number | null;
  warehousePriceMax: number | null;
  farmgatePriceAvg: number | null;
  changeVsPrevVnd: number;
}

export type ForecastComparisonStatus =
  | "in_band"
  | "above_band"
  | "below_band"
  | "pending";

export interface ForecastEvaluationRow {
  id: number;
  reportDate: string;
  targetDate: string;
  horizonDays: 3 | 5 | 7;
  region: RegionCode;
  variety: VarietyCode;
  grade: GradeCode;
  originPriceAvgVnd: number | null;
  lowVnd: number;
  baseVnd: number;
  highVnd: number;
  actualPriceAvgVnd: number | null;
  actualPriceMinVnd: number | null;
  actualPriceMaxVnd: number | null;
  errorFromBaseVnd: number | null;
  status: ForecastComparisonStatus;
}

export interface DailyReportArchiveItem {
  reportDate: string;
  marketHeadline: string;
  borderStatusLabel: string;
  cnyVndRate: number;
  publishedAt: string;
  headlinePrices: Array<{
    region: RegionCode;
    monthongAvg: number | null;
    monthongMin: number | null;
    monthongMax: number | null;
    monthongChange: number;
    ri6Avg: number | null;
    ri6Min: number | null;
    ri6Max: number | null;
    ri6Change: number;
  }>;
  inactiveRegions: InactiveRegionInfo[];
}

export function evaluateForecastAgainstActual(
  lowVnd: number,
  baseVnd: number,
  highVnd: number,
  actualPriceAvgVnd: number | null
): {
  status: ForecastComparisonStatus;
  errorFromBaseVnd: number | null;
} {
  if (actualPriceAvgVnd === null) {
    return { status: "pending", errorFromBaseVnd: null };
  }
  const errorFromBaseVnd = actualPriceAvgVnd - baseVnd;
  if (actualPriceAvgVnd < lowVnd) {
    return { status: "below_band", errorFromBaseVnd };
  }
  if (actualPriceAvgVnd > highVnd) {
    return { status: "above_band", errorFromBaseVnd };
  }
  return { status: "in_band", errorFromBaseVnd };
}

export async function getAllReportDates(): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ reportDate: dailyReports.reportDate })
    .from(dailyReports)
    .orderBy(desc(dailyReports.reportDate));
  return rows.map((r) => r.reportDate);
}

export async function getMarketDashboardData(requestedDate?: string) {
  const db = getDb();

  const reports = await db
    .select()
    .from(dailyReports)
    .orderBy(desc(dailyReports.reportDate));

  if (reports.length === 0) {
    return null;
  }

  const latestDate = reports[0].reportDate;
  const targetReport = requestedDate
    ? reports.find((r) => r.reportDate === requestedDate)
    : reports[0];

  if (!targetReport) {
    return null;
  }

  const currentMonth = Number(targetReport.reportDate.split("-")[1]);

  const [
    chinaRows,
    vnPriceRows,
    forecastRows,
    weatherRows,
    districtMasterRows,
    supplyRows,
    citationRows,
    costRows,
  ] = await Promise.all([
    db
      .select()
      .from(chinaMarketPrices)
      .where(eq(chinaMarketPrices.reportDate, targetReport.reportDate)),
    db
      .select()
      .from(regionalPricesVn)
      .where(eq(regionalPricesVn.reportDate, targetReport.reportDate)),
    db
      .select()
      .from(priceForecasts)
      .where(eq(priceForecasts.reportDate, targetReport.reportDate)),
    db
      .select()
      .from(districtWeatherDaily)
      .where(eq(districtWeatherDaily.reportDate, targetReport.reportDate)),
    db.select().from(growingDistricts),
    db
      .select()
      .from(localSupplyOutlooks)
      .where(eq(localSupplyOutlooks.reportDate, targetReport.reportDate)),
    db
      .select()
      .from(citations)
      .where(eq(citations.reportDate, targetReport.reportDate)),
    db.select().from(costParameters),
  ]);

  const vnPrices: EnrichedRegionalPrice[] = vnPriceRows.map((row) => ({
    id: row.id,
    reportDate: row.reportDate,
    region: row.region as RegionCode,
    variety: row.variety as VarietyCode,
    grade: row.grade as GradeCode,
    isInSeason: row.isInSeason,
    seasonNote: row.seasonNote,
    warehousePriceMin: row.warehousePriceMin,
    warehousePriceAvg: row.warehousePriceAvg,
    warehousePriceMax: row.warehousePriceMax,
    farmgatePriceMin: row.farmgatePriceMin,
    farmgatePriceAvg: row.farmgatePriceAvg,
    farmgatePriceMax: row.farmgatePriceMax,
    fairValueWarehouseVnd: row.fairValueWarehouseVnd,
    spreadWarehouseVnd: row.spreadWarehouseVnd,
    changeVsPrevVnd: row.changeVsPrevVnd,
    verifiedSourceCount: row.verifiedSourceCount,
    netback: JSON.parse(row.netbackBreakdownJson) as NetbackBreakdown,
  }));

  const forecasts: EnrichedForecastBand[] = forecastRows.map((row) => ({
    region: row.region as RegionCode,
    variety: row.variety as VarietyCode,
    grade: row.grade as GradeCode,
    horizonDays: row.horizonDays as 3 | 5 | 7,
    targetDate: row.targetDate,
    lowVnd: row.lowVnd,
    baseVnd: row.baseVnd,
    highVnd: row.highVnd,
    drivers: JSON.parse(row.driversJson) as ForecastDriverDetail[],
  }));

  const districtsWeather: EnrichedDistrictWeather[] = districtMasterRows.map(
    (m) => {
      const w = weatherRows.find((wr) => wr.districtCode === m.code);
      const activeMonths = JSON.parse(m.activeMonthsJson) as number[];
      return {
        code: m.code,
        name: m.name,
        province: m.province,
        country: m.country as "VN" | "CN",
        region: m.region,
        acreageHa: m.acreageHa,
        annualTonsEst: m.annualTonsEst,
        regionWeight: m.regionWeight,
        activeMonths,
        isActiveNow: activeMonths.includes(currentMonth),
        notes: m.notes,
        rainPast3dMm: w?.rainPast3dMm ?? 0,
        rainPast7dMm: w?.rainPast7dMm ?? 0,
        rainNext5dMm: w?.rainNext5dMm ?? 0,
        heavyRainDaysNext5d: w?.heavyRainDaysNext5d ?? 0,
        avgHumidityPct: w?.avgHumidityPct ?? 78,
        tempMinC: w?.tempMinC ?? 22,
        tempMaxC: w?.tempMaxC ?? 32,
        weatherSummary: w?.weatherSummary ?? "",
      };
    }
  );

  return {
    report: targetReport,
    latestDate,
    availableDates: reports.map((r) => r.reportDate),
    chinaPrices: chinaRows,
    vnPrices,
    forecasts,
    districtsWeather,
    localSupplyOutlooks: supplyRows,
    citations: citationRows,
    costParameters: costRows,
  };
}

export async function getLatestMarketDashboardData() {
  return getMarketDashboardData();
}

export async function getMarketHistoryData() {
  const db = getDb();

  const [reportsDesc, allVnPricesAsc, allForecastsDesc] = await Promise.all([
    db.select().from(dailyReports).orderBy(desc(dailyReports.reportDate)),
    db
      .select()
      .from(regionalPricesVn)
      .orderBy(asc(regionalPricesVn.reportDate)),
    db.select().from(priceForecasts).orderBy(desc(priceForecasts.reportDate)),
  ]);

  if (reportsDesc.length === 0) {
    return null;
  }

  // Index giá thực tế theo key: `${reportDate}|${region}|${variety}|${grade}`
  const priceLookup = new Map<
    string,
    {
      avg: number | null;
      min: number | null;
      max: number | null;
      change: number;
    }
  >();

  for (const p of allVnPricesAsc) {
    if (!p.isInSeason || p.warehousePriceAvg === null) continue;
    priceLookup.set(`${p.reportDate}|${p.region}|${p.variety}|${p.grade}`, {
      avg: p.warehousePriceAvg,
      min: p.warehousePriceMin,
      max: p.warehousePriceMax,
      change: p.changeVsPrevVnd,
    });
  }

  const dailySummaries: DailyReportArchiveItem[] = reportsDesc.map((rep) => {
    const dayRows = allVnPricesAsc
      .filter((p) => p.reportDate === rep.reportDate)
      .map((p) => ({
        region: p.region as RegionCode,
        isInSeason: p.isInSeason,
        seasonNote: p.seasonNote,
        warehousePriceAvg: p.warehousePriceAvg,
        warehousePriceMin: p.warehousePriceMin,
        warehousePriceMax: p.warehousePriceMax,
      }));
    const { activeRegions, inactiveRegions } =
      partitionRegionsByAvailability(dayRows);

    return {
      reportDate: rep.reportDate,
      marketHeadline: rep.marketHeadline,
      borderStatusLabel: rep.borderStatusLabel,
      cnyVndRate: rep.cnyVndRate,
      publishedAt: rep.publishedAt,
      headlinePrices: activeRegions.map((reg) => {
        const mt = priceLookup.get(`${rep.reportDate}|${reg}|monthong|A`);
        const r6 = priceLookup.get(`${rep.reportDate}|${reg}|ri6|A`);
        return {
          region: reg,
          monthongAvg: mt?.avg ?? null,
          monthongMin: mt?.min ?? null,
          monthongMax: mt?.max ?? null,
          monthongChange: mt?.change ?? 0,
          ri6Avg: r6?.avg ?? null,
          ri6Min: r6?.min ?? null,
          ri6Max: r6?.max ?? null,
          ri6Change: r6?.change ?? 0,
        };
      }),
      inactiveRegions,
    };
  });

  const priceSeries: HistoricalPricePoint[] = allVnPricesAsc
    .filter((p) => p.isInSeason && p.warehousePriceAvg !== null)
    .map((p) => ({
      reportDate: p.reportDate,
      region: p.region as RegionCode,
      variety: p.variety as VarietyCode,
      grade: p.grade as GradeCode,
      warehousePriceMin: p.warehousePriceMin,
      warehousePriceAvg: p.warehousePriceAvg,
      warehousePriceMax: p.warehousePriceMax,
      farmgatePriceAvg: p.farmgatePriceAvg,
      changeVsPrevVnd: p.changeVsPrevVnd,
    }));

  const forecastComparisons: ForecastEvaluationRow[] = allForecastsDesc.map(
    (f) => {
      const originKey = `${f.reportDate}|${f.region}|${f.variety}|${f.grade}`;
      const targetKey = `${f.targetDate}|${f.region}|${f.variety}|${f.grade}`;
      const originRec = priceLookup.get(originKey);
      const targetRec = priceLookup.get(targetKey);
      const actualAvg = targetRec?.avg ?? null;

      const { status, errorFromBaseVnd } = evaluateForecastAgainstActual(
        f.lowVnd,
        f.baseVnd,
        f.highVnd,
        actualAvg
      );

      return {
        id: f.id,
        reportDate: f.reportDate,
        targetDate: f.targetDate,
        horizonDays: f.horizonDays as 3 | 5 | 7,
        region: f.region as RegionCode,
        variety: f.variety as VarietyCode,
        grade: f.grade as GradeCode,
        originPriceAvgVnd: originRec?.avg ?? null,
        lowVnd: f.lowVnd,
        baseVnd: f.baseVnd,
        highVnd: f.highVnd,
        actualPriceAvgVnd: actualAvg,
        actualPriceMinVnd: targetRec?.min ?? null,
        actualPriceMaxVnd: targetRec?.max ?? null,
        errorFromBaseVnd,
        status,
      };
    }
  );

  return {
    latestDate: reportsDesc[0].reportDate,
    dailySummaries,
    priceSeries,
    forecastComparisons,
  };
}
