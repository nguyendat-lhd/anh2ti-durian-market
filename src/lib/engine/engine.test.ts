import { describe, it, expect } from "vitest";
import { DEFAULT_COST_PARAMETERS } from "@/db/constants";
import { evaluateForecastAgainstActual } from "@/lib/queries";
import { partitionRegionsByAvailability } from "@/lib/region-availability";
import { computeOrchardReferenceBand } from "./orchard-reference";
import { calculateNetbackFairValue } from "./netback";
import { calculateRegionalForecastBands } from "./forecast";

describe("Durian Quantitative Pricing & Forecast Engine", () => {
  it("computes Netback Fair Value matching real-world Mien Tay Monthong Grade A prices (~92,000 VND/kg)", () => {
    const mienTayCost = DEFAULT_COST_PARAMETERS.find(
      (c) => c.region === "mien_tay"
    )!;
    const result = calculateNetbackFairValue({
      chinaWholesalePriceCnyPerKg: 38, // ~19 NDT/cân tại Chợ Giang Nam Quảng Châu
      cnyVndRate: 3550,
      costParams: mienTayCost,
      variety: "monthong",
      grade: "A",
      isDirectGradeQuote: true,
      borderStatusScore: 0,
    });

    // Kiểm chứng nằm sát mặt bằng thực tế 90.000 - 95.000 đ/kg tại Tiền Giang
    expect(result.fairValueWarehouseVnd).toBeGreaterThanOrEqual(90000);
    expect(result.fairValueWarehouseVnd).toBeLessThanOrEqual(94000);
    expect(result.impliedFarmgateVnd).toBe(result.fairValueWarehouseVnd - 4000);
  });

  it("reflects regional freight advantage: Tay Nguyen Fair Value > Mien Tay Fair Value for identical China price", () => {
    const mienTayCost = DEFAULT_COST_PARAMETERS.find((c) => c.region === "mien_tay")!;
    const tayNguyenCost = DEFAULT_COST_PARAMETERS.find((c) => c.region === "tay_nguyen")!;

    const mt = calculateNetbackFairValue({
      chinaWholesalePriceCnyPerKg: 38,
      cnyVndRate: 3550,
      costParams: mienTayCost,
      variety: "monthong",
      grade: "A",
      isDirectGradeQuote: true,
    });
    const tn = calculateNetbackFairValue({
      chinaWholesalePriceCnyPerKg: 38,
      cnyVndRate: 3550,
      costParams: tayNguyenCost,
      variety: "monthong",
      grade: "A",
      isDirectGradeQuote: true,
    });

    expect(tn.fairValueWarehouseVnd).toBeGreaterThan(mt.fairValueWarehouseVnd);
  });

  it("handles Optional localSupplyCondition cleanly (neutral re-weighting when null vs upward push when scarce)", () => {
    const sampleDistricts = [
      {
        districtCode: "tg_cai_lay",
        districtName: "Cai Lậy",
        regionWeight: 0.6,
        isActiveHarvestMonth: true,
        rainPast3dMm: 8,
        rainNext5dMm: 10,
        heavyRainDaysNext5d: 0,
        avgHumidityPct: 76,
      },
      {
        districtCode: "tg_cai_be",
        districtName: "Cái Bè",
        regionWeight: 0.4,
        isActiveHarvestMonth: true,
        rainPast3dMm: 12,
        rainNext5dMm: 14,
        heavyRainDaysNext5d: 0,
        avgHumidityPct: 78,
      },
    ];

    const withoutLocalSupply = calculateRegionalForecastBands({
      reportDate: "2026-11-12",
      grade: "A",
      currentWarehouseAvgVnd: 92000,
      fairValueWarehouseVnd: 92500,
      china3dChangeCnyPerKg: 0.5,
      cnyVndRate: 3550,
      borderStatusScore: 0.2,
      chinaArrivalScore: 0.3,
      thaiCompetitionScore: 0.5,
      localSupplyCondition: null,
      districtWeather: sampleDistricts,
    });

    const withScarceSupply = calculateRegionalForecastBands({
      reportDate: "2026-11-12",
      grade: "A",
      currentWarehouseAvgVnd: 92000,
      fairValueWarehouseVnd: 92500,
      china3dChangeCnyPerKg: 0.5,
      cnyVndRate: 3550,
      borderStatusScore: 0.2,
      chinaArrivalScore: 0.3,
      thaiCompetitionScore: 0.5,
      localSupplyCondition: "scarce",
      localSupplyNote: "Đầu vụ nghịch sản lượng cắt bói còn ít",
      districtWeather: sampleDistricts,
    });

    expect(withoutLocalSupply).toHaveLength(3);
    const weightsSum = withoutLocalSupply[1].drivers.reduce(
      (sum, d) => sum + d.normalizedWeight,
      0
    );
    expect(weightsSum).toBeCloseTo(1.0, 2);

    // Khi nguồn cung khan hiếm ('scarce'), dự báo cơ sở 5 ngày phải cao hơn khi trung tính
    expect(withScarceSupply[1].baseVnd).toBeGreaterThan(
      withoutLocalSupply[1].baseVnd
    );
    // Đảm bảo luôn đúng thứ tự Low < Base < High
    for (const band of withScarceSupply) {
      expect(band.lowVnd).toBeLessThan(band.baseVnd);
      expect(band.baseVnd).toBeLessThan(band.highVnd);
    }
  });

  it("evaluates historical forecast bands against actual realized prices accurately", () => {
    expect(evaluateForecastAgainstActual(90000, 94000, 98000, null)).toEqual({
      status: "pending",
      errorFromBaseVnd: null,
    });
    expect(evaluateForecastAgainstActual(90000, 94000, 98000, 95000)).toEqual({
      status: "in_band",
      errorFromBaseVnd: 1000,
    });
    expect(evaluateForecastAgainstActual(90000, 94000, 98000, 100000)).toEqual({
      status: "above_band",
      errorFromBaseVnd: 6000,
    });
    expect(evaluateForecastAgainstActual(90000, 94000, 98000, 88000)).toEqual({
      status: "below_band",
      errorFromBaseVnd: -6000,
    });
  });

  it("partitions 1, 2, or 3 active regions cleanly so inactive regions are omitted from price UI", () => {
    // 1 vùng có hàng (VD: Tháng 1-2 chỉ có Miền Tây nghịch vụ)
    const oneRegion = partitionRegionsByAvailability([
      {
        region: "mien_tay",
        isInSeason: true,
        warehousePriceAvg: 95000,
      },
    ]);
    expect(oneRegion.activeRegions).toEqual(["mien_tay"]);
    expect(oneRegion.inactiveRegions.map((r) => r.region)).toEqual([
      "mien_dong",
      "tay_nguyen",
    ]);

    // 2 vùng có hàng (VD: Tháng 11 có Miền Tây & Tây Nguyên, Miền Đông ngoài vụ)
    const twoRegions = partitionRegionsByAvailability([
      { region: "mien_tay", isInSeason: true, warehousePriceAvg: 94500 },
      {
        region: "mien_dong",
        isInSeason: false,
        seasonNote: "Ngoài vụ thu hoạch chính",
        warehousePriceAvg: null,
      },
      { region: "tay_nguyen", isInSeason: true, warehousePriceAvg: 75500 },
    ]);
    expect(twoRegions.activeRegions).toEqual(["mien_tay", "tay_nguyen"]);
    expect(twoRegions.inactiveRegions).toEqual([
      { region: "mien_dong", reason: "Ngoài vụ thu hoạch chính" },
    ]);

    // 3 vùng cùng có hàng (VD: Giao mùa tháng 5-6)
    const threeRegions = partitionRegionsByAvailability([
      { region: "mien_tay", isInSeason: true, warehousePriceAvg: 85000 },
      { region: "mien_dong", isInSeason: true, warehousePriceAvg: 82000 },
      { region: "tay_nguyen", isInSeason: true, warehousePriceAvg: 84000 },
    ]);
    expect(threeRegions.activeRegions).toEqual([
      "mien_tay",
      "mien_dong",
      "tay_nguyen",
    ]);
    expect(threeRegions.inactiveRegions).toHaveLength(0);
  });

  it("computes realistic monotonic orchard reference bands as fruit grade ratio changes", () => {
    const prices = {
      gradeAMin: 85000,
      gradeAMax: 94000,
      gradeBMin: 68000,
      gradeBMax: 76000,
      gradeCMin: 42000,
      gradeCMax: 50000,
      gradeAChangeVnd: 1500,
      gradeBChangeVnd: 1000,
      gradeCChangeVnd: 0,
    };

    const excellent = computeOrchardReferenceBand(prices, {
      pctA: 70,
      pctB: 20,
      pctC: 10,
    });
    const average = computeOrchardReferenceBand(prices, {
      pctA: 40,
      pctB: 35,
      pctC: 25,
    });
    const tail = computeOrchardReferenceBand(prices, {
      pctA: 25,
      pctB: 45,
      pctC: 30,
    });

    expect(excellent.lowVndPerKg).toBeGreaterThan(average.lowVndPerKg);
    expect(average.lowVndPerKg).toBeGreaterThan(tail.lowVndPerKg);
    expect(excellent.highVndPerKg).toBeLessThanOrEqual(prices.gradeAMax);
    expect(tail.lowVndPerKg).toBeGreaterThanOrEqual(prices.gradeCMin);
    expect(excellent.changeVsPrevVnd).toBeGreaterThan(0);
    expect(excellent.changeVsPrevVnd).toBeGreaterThan(tail.changeVsPrevVnd);
  });
});

