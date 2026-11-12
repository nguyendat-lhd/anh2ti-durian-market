export interface OrchardGradePrices {
  gradeAMin: number;
  gradeAMax: number;
  gradeBMin: number;
  gradeBMax: number;
  gradeCMin: number;
  gradeCMax: number;
}

export interface OrchardRatioInput {
  pctA: number; // 0..100
  pctB: number; // 0..100
  pctC: number; // 0..100 (pctA + pctB + pctC = 100)
}

export interface OrchardReferenceBand {
  lowVndPerKg: number;
  highVndPerKg: number;
  midVndPerKg: number;
}

export interface OrchardPreset {
  id: string;
  title: string;
  subtitle: string;
  pctA: number;
  pctB: number;
  pctC: number;
}

export const ORCHARD_PRESETS: OrchardPreset[] = [
  {
    id: "excellent",
    title: "Vườn trái đẹp đồng đều",
    subtitle: "70% Loại A • 20% Loại B • 10% Xô/Kem",
    pctA: 70,
    pctB: 20,
    pctC: 10,
  },
  {
    id: "good",
    title: "Vườn trái khá (Phổ biến)",
    subtitle: "55% Loại A • 30% Loại B • 15% Xô/Kem",
    pctA: 55,
    pctB: 30,
    pctC: 15,
  },
  {
    id: "average",
    title: "Vườn trái trung bình",
    subtitle: "40% Loại A • 35% Loại B • 25% Xô/Kem",
    pctA: 40,
    pctB: 35,
    pctC: 25,
  },
  {
    id: "tail",
    title: "Vườn cuối đợt / trái không đều",
    subtitle: "25% Loại A • 45% Loại B • 30% Xô/Kem",
    pctA: 25,
    pctB: 45,
    pctC: 30,
  },
];

function roundToNearest500(val: number): number {
  return Math.round(val / 500) * 500;
}

/**
 * Tính khung giá tham khảo tại vườn theo tỉ lệ trái (chạy ngầm, chỉ xuất khung tham khảo tròn 500đ/kg).
 */
export function computeOrchardReferenceBand(
  prices: OrchardGradePrices,
  ratio: OrchardRatioInput
): OrchardReferenceBand {
  const total = Math.max(1, ratio.pctA + ratio.pctB + ratio.pctC);
  const wA = ratio.pctA / total;
  const wB = ratio.pctB / total;
  const wC = ratio.pctC / total;

  const rawMin =
    wA * prices.gradeAMin + wB * prices.gradeBMin + wC * prices.gradeCMin;
  const rawMax =
    wA * prices.gradeAMax + wB * prices.gradeBMax + wC * prices.gradeCMax;

  // Biên độ hao hụt phân loại tự nhiên ngoài vườn khi tỉ lệ hàng dạt cao
  const sortingBufferFactor = 1 - wC * 0.04;

  const lowVndPerKg = Math.max(
    10000,
    roundToNearest500(rawMin * sortingBufferFactor)
  );
  const highVndPerKg = Math.max(
    lowVndPerKg + 2000,
    roundToNearest500(rawMax)
  );
  const midVndPerKg = roundToNearest500((lowVndPerKg + highVndPerKg) / 2);

  return {
    lowVndPerKg,
    highVndPerKg,
    midVndPerKg,
  };
}
