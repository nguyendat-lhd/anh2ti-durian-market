import {
  SUPPLY_CONDITION_META,
  type GradeCode,
  type SupplyCondition,
} from "@/db/constants";
import { roundTo500 } from "./netback";

export interface DistrictWeatherInput {
  districtCode: string;
  districtName: string;
  regionWeight: number;
  isActiveHarvestMonth: boolean;
  rainPast3dMm: number;
  rainNext5dMm: number;
  heavyRainDaysNext5d: number;
  avgHumidityPct: number;
}

export interface ForecastDriverDetail {
  key:
    | "china_netback"
    | "local_supply"
    | "border_clearance"
    | "external_supply"
    | "district_weather";
  label: string;
  available: boolean;
  normalizedWeight: number;
  rawSignalNote: string;
  contribution5dVnd: number;
}

export interface HorizonForecastResult {
  horizonDays: 3 | 5 | 7;
  targetDate: string; // YYYY-MM-DD
  lowVnd: number;
  baseVnd: number;
  highVnd: number;
  drivers: ForecastDriverDetail[];
  weightedRainNext5dMm: number;
  rainDispersionMm: number;
}

export interface CalculateForecastParams {
  reportDate: string; // YYYY-MM-DD
  grade: GradeCode;
  /** Giá thu mua trung bình tại kho hôm nay (nếu vùng đang nghỉ vụ thì truyền null, hệ thống neo theo Fair Value) */
  currentWarehouseAvgVnd: number | null;
  fairValueWarehouseVnd: number;
  /**
   * Mức chênh lệch "bình thường" (Hòa vốn − Giá kho) của chính vùng/giống/loại này trong các kỳ gần đây
   * (trung vị). Mô hình chi phí không bắt được toàn bộ chi phí thực tế (thuế, hao hụt, biên lợi nhuận…),
   * nên chỉ phần chênh lệch VƯỢT mức bình thường mới là tín hiệu hội tụ giá.
   *  - number    → tín hiệu = (Hòa vốn − Giá kho) − mức bình thường
   *  - null      → chưa có lịch sử: bỏ tín hiệu mức, chỉ dùng xu hướng 3 ngày
   *  - undefined → cách tính cũ (chênh lệch tuyệt đối)
   */
  netbackNormalGapVnd?: number | null;
  china3dChangeCnyPerKg: number;
  /**
   * Giá bình quân hiện tại tại chợ TQ (NDT/kg). Khi có, xu hướng 3 ngày được truyền dẫn theo %
   * (giá TQ giảm 10% → áp lực −10% lên giá kho) thay vì quy đổi nguyên NDT sang VNĐ, vì giá tại chợ TQ
   * cao gần gấp đôi giá kho trong nước.
   */
  chinaAvgCnyPerKg?: number | null;
  cnyVndRate: number;
  borderStatusScore: number; // -2..+1
  chinaArrivalScore: number; // -2..+1
  thaiCompetitionScore: number; // -2..+1
  /** Tham số Optional: Dự báo sản lượng cung ứng của địa phương */
  localSupplyCondition?: SupplyCondition | null;
  localSupplyNote?: string | null;
  districtWeather: DistrictWeatherInput[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Tính toán Khung Giá Dự Báo Khách Quan 3 – 5 – 7 Ngày tới.
 * Tuyệt đối KHÔNG xuất khuyến nghị Mua hay Bán.
 */
export function calculateRegionalForecastBands(
  params: CalculateForecastParams
): HorizonForecastResult[] {
  const {
    reportDate,
    grade,
    currentWarehouseAvgVnd,
    fairValueWarehouseVnd,
    netbackNormalGapVnd,
    china3dChangeCnyPerKg,
    chinaAvgCnyPerKg = null,
    cnyVndRate,
    borderStatusScore,
    chinaArrivalScore,
    thaiCompetitionScore,
    localSupplyCondition = null,
    localSupplyNote = null,
    districtWeather,
  } = params;

  const anchorVnd = currentWarehouseAvgVnd ?? fairValueWarehouseVnd;
  const gradeSensitivity = grade === "A" ? 1.0 : grade === "B" ? 0.82 : 0.55;

  // 1. Tín hiệu hội tụ Giá Hòa Vốn TQ + Xu hướng 3 ngày chợ TQ (độ trễ truyền dẫn 48-72h)
  const absoluteGapVnd = fairValueWarehouseVnd - anchorVnd;
  const netbackGapVnd = clamp(
    netbackNormalGapVnd === undefined
      ? absoluteGapVnd
      : netbackNormalGapVnd === null
        ? 0
        : absoluteGapVnd - netbackNormalGapVnd,
    -14000,
    14000
  );
  const chinaBaseCnyPerKg =
    chinaAvgCnyPerKg != null ? chinaAvgCnyPerKg - china3dChangeCnyPerKg : null;
  const chinaTrendVnd = clamp(
    chinaBaseCnyPerKg != null && chinaBaseCnyPerKg > 0
      ? (china3dChangeCnyPerKg / chinaBaseCnyPerKg) * anchorVnd
      : china3dChangeCnyPerKg * cnyVndRate,
    -12000,
    12000
  );
  const rawChinaImpulse =
    (0.55 * netbackGapVnd + 0.65 * chinaTrendVnd) * gradeSensitivity;

  // 2. Tham số Optional: Độ khan hiếm / dồi dào nguồn cung nội địa tại địa phương
  const hasLocalSupply =
    localSupplyCondition !== null && localSupplyCondition !== undefined;
  const localSupplyScore = hasLocalSupply
    ? SUPPLY_CONDITION_META[localSupplyCondition].score
    : 0;
  const rawLocalSupplyImpulse = localSupplyScore * 4500 * gradeSensitivity;

  // 3. Tín hiệu Cửa khẩu & Kiểm dịch GACC
  const clampedBorder = clamp(borderStatusScore, -2, 1);
  const rawBorderImpulse = clampedBorder * 4200 * gradeSensitivity;

  // 4. Nguồn cung chợ TQ & Đối thủ Thái Lan
  const combinedExtScore =
    clamp(chinaArrivalScore, -2, 1) * 0.6 +
    clamp(thaiCompetitionScore, -2, 1) * 0.4;
  const rawExtSupplyImpulse = combinedExtScore * 3800 * gradeSensitivity;

  // 5. Lưới thời tiết các huyện trọng điểm (trung bình có trọng số sản lượng)
  const activeDistricts = districtWeather.filter((d) => d.isActiveHarvestMonth);
  const effectivePool =
    activeDistricts.length > 0 ? activeDistricts : districtWeather;
  const weightSum =
    effectivePool.reduce((acc, d) => acc + d.regionWeight, 0) || 1;

  const weightedRainNext5dMm =
    effectivePool.reduce(
      (acc, d) => acc + d.rainNext5dMm * d.regionWeight,
      0
    ) / weightSum;
  const weightedRainPast3dMm =
    effectivePool.reduce(
      (acc, d) => acc + d.rainPast3dMm * d.regionWeight,
      0
    ) / weightSum;

  // Độ phân tán lượng mưa giữa các huyện trong cùng vùng (phản ánh phân hóa chất lượng trái)
  const varianceRain =
    effectivePool.reduce(
      (acc, d) =>
        acc +
        d.regionWeight * Math.pow(d.rainNext5dMm - weightedRainNext5dMm, 2),
      0
    ) / weightSum;
  const rainDispersionMm = Math.sqrt(varianceRain);

  let weatherScore = 0; // [-1.5 .. +0.6]
  const effectiveRainIndex = weightedRainNext5dMm * 0.65 + weightedRainPast3dMm * 0.35;
  if (effectiveRainIndex <= 12) {
    weatherScore = 0.5; // Khô ráo thuận lợi, cơm ráo chất lượng cao
  } else if (effectiveRainIndex <= 35) {
    weatherScore = 0; // Mưa rào nhẹ bình thường
  } else if (effectiveRainIndex <= 70) {
    weatherScore = -0.75; // Mưa vừa-lớn, lưu ý độ khô cơm
  } else {
    weatherScore = -1.4; // Mưa dầm lớn diện rộng
  }
  const rawWeatherImpulse = weatherScore * 3200 * gradeSensitivity;

  // Chuẩn hóa lại trọng số nếu tham số Optional (localSupplyCondition) để trống
  const baseWeights = {
    china_netback: 0.45,
    local_supply: hasLocalSupply ? 0.18 : 0,
    border_clearance: 0.15,
    external_supply: 0.12,
    district_weather: 0.1,
  };
  const totalWeight = Object.values(baseWeights).reduce((a, b) => a + b, 0);

  const normalizedWeights = {
    china_netback: baseWeights.china_netback / totalWeight,
    local_supply: baseWeights.local_supply / totalWeight,
    border_clearance: baseWeights.border_clearance / totalWeight,
    external_supply: baseWeights.external_supply / totalWeight,
    district_weather: baseWeights.district_weather / totalWeight,
  };

  // Để các xung lực có độ nhạy thực tế đúng biên độ ngày, nhân hệ số quy chuẩn 2.2 cho cửa sổ 5 ngày
  const scaleFactor = 2.2;
  const contrib5d = {
    china_netback: Math.round(
      rawChinaImpulse * normalizedWeights.china_netback * scaleFactor
    ),
    local_supply: Math.round(
      rawLocalSupplyImpulse * normalizedWeights.local_supply * scaleFactor
    ),
    border_clearance: Math.round(
      rawBorderImpulse * normalizedWeights.border_clearance * scaleFactor
    ),
    external_supply: Math.round(
      rawExtSupplyImpulse * normalizedWeights.external_supply * scaleFactor
    ),
    district_weather: Math.round(
      rawWeatherImpulse * normalizedWeights.district_weather * scaleFactor
    ),
  };

  const netDelta5dVnd =
    contrib5d.china_netback +
    contrib5d.local_supply +
    contrib5d.border_clearance +
    contrib5d.external_supply +
    contrib5d.district_weather;

  const drivers: ForecastDriverDetail[] = [
    {
      key: "china_netback",
      label: "Truyền dẫn Giá Chợ Trung Quốc (Độ trễ 48–72h)",
      available: true,
      normalizedWeight: Number(normalizedWeights.china_netback.toFixed(3)),
      rawSignalNote:
        `${netbackNormalGapVnd === undefined ? "Chênh lệch Hòa vốn" : "Chênh lệch Hòa vốn so với mức bình thường"}: ${netbackGapVnd >= 0 ? "+" : ""}${netbackGapVnd.toLocaleString("vi-VN")}đ/kg` +
        `${netbackNormalGapVnd === null ? " (chưa đủ lịch sử)" : ""}` +
        ` • Xu hướng 3N TQ: ${china3dChangeCnyPerKg >= 0 ? "+" : ""}${china3dChangeCnyPerKg} NDT/kg` +
        `${chinaBaseCnyPerKg != null && chinaBaseCnyPerKg > 0 ? ` (${((china3dChangeCnyPerKg / chinaBaseCnyPerKg) * 100).toFixed(1)}%)` : ""}`,
      contribution5dVnd: contrib5d.china_netback,
    },
    {
      key: "local_supply",
      label: "Sản lượng Cung ứng Địa phương (Optional)",
      available: hasLocalSupply,
      normalizedWeight: Number(normalizedWeights.local_supply.toFixed(3)),
      rawSignalNote: hasLocalSupply
        ? `${SUPPLY_CONDITION_META[localSupplyCondition!].label}${localSupplyNote ? ` — ${localSupplyNote}` : ""}`
        : "Chưa có báo cáo sản lượng mới (Trọng số tự động phân bổ trung tính)",
      contribution5dVnd: contrib5d.local_supply,
    },
    {
      key: "border_clearance",
      label: "Thông quan Cửa khẩu & Kiểm dịch GACC",
      available: true,
      normalizedWeight: Number(normalizedWeights.border_clearance.toFixed(3)),
      rawSignalNote: `Điểm thông quan: ${clampedBorder >= 0 ? "+" : ""}${clampedBorder.toFixed(1)}`,
      contribution5dVnd: contrib5d.border_clearance,
    },
    {
      key: "external_supply",
      label: "Lượng hàng về Chợ TQ & Đối thủ Thái Lan",
      available: true,
      normalizedWeight: Number(normalizedWeights.external_supply.toFixed(3)),
      rawSignalNote: `Điểm cạnh tranh cung ngoại: ${combinedExtScore >= 0 ? "+" : ""}${combinedExtScore.toFixed(2)}`,
      contribution5dVnd: contrib5d.external_supply,
    },
    {
      key: "district_weather",
      label: "Thời tiết Trọng số các Huyện Vùng trồng",
      available: true,
      normalizedWeight: Number(normalizedWeights.district_weather.toFixed(3)),
      rawSignalNote: `Mưa dự báo 5N tới: ${weightedRainNext5dMm.toFixed(1)} mm (Độ lệch giữa các huyện: ±${rainDispersionMm.toFixed(1)} mm)`,
      contribution5dVnd: contrib5d.district_weather,
    },
  ];

  // Biên độ dao động cơ sở 3 ngày (~3.000đ cho Loại A), mở rộng khi cửa khẩu bất định hoặc mưa phân hóa mạnh
  const baseSigma3d = (grade === "A" ? 3000 : grade === "B" ? 2500 : 1800);
  const borderUncertainty = clampedBorder < -0.5 ? Math.abs(clampedBorder) * 0.22 : 0;
  const weatherUncertainty =
    (weightedRainNext5dMm > 45 ? 0.15 : 0) +
    (rainDispersionMm > 20 ? 0.12 : 0);

  const horizons: Array<{ days: 3 | 5 | 7; gamma: number }> = [
    { days: 3, gamma: 0.68 },
    { days: 5, gamma: 1.0 },
    { days: 7, gamma: 1.24 },
  ];

  return horizons.map(({ days, gamma }) => {
    const rawBase = Math.max(15000, anchorVnd + netDelta5dVnd * gamma);
    const baseVnd = roundTo500(rawBase);

    const sigma =
      baseSigma3d *
      Math.sqrt(days / 3) *
      (1 + borderUncertainty + weatherUncertainty);

    const lowVnd = roundTo500(Math.max(12000, baseVnd - sigma));
    const highVnd = roundTo500(baseVnd + sigma);

    return {
      horizonDays: days,
      targetDate: addDaysIso(reportDate, days),
      lowVnd,
      baseVnd,
      highVnd,
      drivers,
      weightedRainNext5dMm: Number(weightedRainNext5dMm.toFixed(1)),
      rainDispersionMm: Number(rainDispersionMm.toFixed(1)),
    };
  });
}

