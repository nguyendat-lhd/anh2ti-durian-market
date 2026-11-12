export interface OrchardGradePrices {
  gradeAMin: number;
  gradeAMax: number;
  gradeBMin: number;
  gradeBMax: number;
  gradeCMin: number;
  gradeCMax: number;
  gradeAChangeVnd?: number;
  gradeBChangeVnd?: number;
  gradeCChangeVnd?: number;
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
  changeVsPrevVnd: number;
}

export interface OrchardPreset {
  id: string;
  localRatioCode: string; // Ngôn ngữ địa phương: "8/2", "7/3", "6/4", "5/5"
  title: string;
  subtitle: string;
  pctA: number;
  pctB: number;
  pctC: number;
}

export const ORCHARD_PRESETS: OrchardPreset[] = [
  {
    id: "8_2",
    localRatioCode: "8/2",
    title: "Vườn 8/2 (Trái rất đẹp)",
    subtitle: "8 phần Hàng Nhất (A) • 2 phần Nhì & rớt nhẹ",
    pctA: 80,
    pctB: 15,
    pctC: 5,
  },
  {
    id: "7_3",
    localRatioCode: "7/3",
    title: "Vườn 7/3 (Khá – Phổ biến)",
    subtitle: "7 phần Hàng Nhất (A) • 3 phần Nhì & rớt loại",
    pctA: 70,
    pctB: 20,
    pctC: 10,
  },
  {
    id: "6_4",
    localRatioCode: "6/4",
    title: "Vườn 6/4 (Trung bình khá)",
    subtitle: "6 phần Hàng Nhất (A) • 4 phần Nhì & rớt loại",
    pctA: 60,
    pctB: 30,
    pctC: 10,
  },
  {
    id: "5_5",
    localRatioCode: "5/5",
    title: "Vườn 5/5 (Cuối đợt / Nhiều nhì)",
    subtitle: "5 phần Hàng Nhất (A) • 5 phần Nhì & xô kem",
    pctA: 50,
    pctB: 35,
    pctC: 15,
  },
];

/**
 * Quy đổi phần trăm Hàng Nhất (Loại A) sang cách gọi quen thuộc của nhà vườn & thương lái (VD: 8/2, 7/3, 6/4...)
 */
export function formatLocalOrchardRatioLabel(pctA: number): string {
  const firstPart = Math.min(9, Math.max(1, Math.round(pctA / 10)));
  const secondPart = 10 - firstPart;
  return `${firstPart}/${secondPart}`;
}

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

  const rawChange =
    wA * (prices.gradeAChangeVnd ?? 0) +
    wB * (prices.gradeBChangeVnd ?? 0) +
    wC * (prices.gradeCChangeVnd ?? 0);
  const changeVsPrevVnd = Math.round(rawChange / 100) * 100;

  return {
    lowVndPerKg,
    highVndPerKg,
    midVndPerKg,
    changeVsPrevVnd,
  };
}
