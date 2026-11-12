import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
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

export interface EnrichedRegionalPrice {
  id: number;
  reportDate: string;
  region: "mien_tay" | "mien_dong" | "tay_nguyen";
  variety: "monthong" | "ri6";
  grade: "A" | "B" | "C_kem";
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
  region: "mien_tay" | "mien_dong" | "tay_nguyen";
  variety: "monthong" | "ri6";
  grade: "A" | "B" | "C_kem";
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

export async function getLatestMarketDashboardData() {
  const db = getDb();

  const reports = await db
    .select()
    .from(dailyReports)
    .orderBy(desc(dailyReports.reportDate));

  if (reports.length === 0) {
    return null;
  }

  const latestReport = reports[0];
  const currentMonth = Number(latestReport.reportDate.split("-")[1]);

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
      .where(eq(chinaMarketPrices.reportDate, latestReport.reportDate)),
    db
      .select()
      .from(regionalPricesVn)
      .where(eq(regionalPricesVn.reportDate, latestReport.reportDate)),
    db
      .select()
      .from(priceForecasts)
      .where(eq(priceForecasts.reportDate, latestReport.reportDate)),
    db
      .select()
      .from(districtWeatherDaily)
      .where(eq(districtWeatherDaily.reportDate, latestReport.reportDate)),
    db.select().from(growingDistricts),
    db
      .select()
      .from(localSupplyOutlooks)
      .where(eq(localSupplyOutlooks.reportDate, latestReport.reportDate)),
    db
      .select()
      .from(citations)
      .where(eq(citations.reportDate, latestReport.reportDate)),
    db.select().from(costParameters),
  ]);

  const vnPrices: EnrichedRegionalPrice[] = vnPriceRows.map((row) => ({
    id: row.id,
    reportDate: row.reportDate,
    region: row.region as "mien_tay" | "mien_dong" | "tay_nguyen",
    variety: row.variety as "monthong" | "ri6",
    grade: row.grade as "A" | "B" | "C_kem",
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
    region: row.region as "mien_tay" | "mien_dong" | "tay_nguyen",
    variety: row.variety as "monthong" | "ri6",
    grade: row.grade as "A" | "B" | "C_kem",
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
    report: latestReport,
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
