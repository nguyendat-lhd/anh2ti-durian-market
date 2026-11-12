import type { GradeCode, RegionCostSeed, VarietyCode } from "@/db/constants";

export interface NetbackBreakdown {
  chinaPriceCnyPerKg: number;
  cnyVndRate: number;
  gradeAdjustmentFactor: number;
  effectiveChinaPriceCnyPerKg: number;
  grossChinaRevenueVnd: number;
  stallCommissionVnd: number;
  marketEntryFeeVnd: number;
  netMarketProceedsVnd: number;
  effectiveShrinkageRate: number;
  shrinkageLossVnd: number;
  revenuePerExportedKgVnd: number;
  cnImportVatVnd: number;
  vnDomesticTruckVnd: number;
  borderAndCnTruckVnd: number;
  packingAndLabVnd: number;
  warehouseMarginVnd: number;
  totalSupplyChainDeductionsVnd: number;
  fairValueWarehouseVnd: number;
  impliedFarmgateVnd: number;
}

export function roundTo500(value: number): number {
  return Math.round(value / 500) * 500;
}

export function getDefaultGradeFactor(variety: VarietyCode, grade: GradeCode): number {
  if (grade === "A") return 1.0;
  if (grade === "B") return variety === "monthong" ? 0.82 : 0.8;
  // Hàng C / Kem / Xô tách múi cấp đông hoặc tiêu thụ nội địa
  return variety === "monthong" ? 0.49 : 0.48;
}

export interface CalculateNetbackParams {
  /** Giá sỉ tham chiếu tại chợ đầu mối TQ (NDT/kg tịnh, chuẩn Loại A hoặc đúng loại) */
  chinaWholesalePriceCnyPerKg: number;
  cnyVndRate: number;
  costParams: RegionCostSeed;
  variety: VarietyCode;
  grade: GradeCode;
  /** Nếu truyền vào báo giá đã tách riêng đúng phẩm cấp thì đặt true */
  isDirectGradeQuote?: boolean;
  /** Điểm thông quan cửa khẩu [-2..+1]; nếu âm (ùn ứ) sẽ làm tăng hao hụt ngót cân/chín rụng */
  borderStatusScore?: number;
}

/**
 * Tính toán Giá Hòa Vốn Thu Mua Tại Kho VN (Export Parity / Netback Fair Value)
 * từ giá bán sỉ tại chợ đầu mối Trung Quốc trừ ngược toàn bộ chi phí 1 container 40RF.
 */
export function calculateNetbackFairValue(params: CalculateNetbackParams): NetbackBreakdown {
  const {
    chinaWholesalePriceCnyPerKg,
    cnyVndRate,
    costParams,
    variety,
    grade,
    isDirectGradeQuote = false,
    borderStatusScore = 0,
  } = params;

  const gradeAdjustmentFactor = isDirectGradeQuote
    ? 1.0
    : getDefaultGradeFactor(variety, grade);

  const effectiveChinaPriceCnyPerKg = Number(
    (chinaWholesalePriceCnyPerKg * gradeAdjustmentFactor).toFixed(2)
  );

  // 1. Doanh thu gộp quy đổi VNĐ tại sạp chợ đầu mối TQ
  const grossChinaRevenueVnd = Math.round(effectiveChinaPriceCnyPerKg * cnyVndRate);

  // 2. Trừ hoa hồng đại lý sạp (3-5%) và phí cổng chợ / sang xe nhỏ
  const stallCommissionVnd = Math.round(
    grossChinaRevenueVnd * costParams.stallCommissionRate
  );
  const marketEntryFeeVnd = costParams.marketEntryFeeVndPerKg;
  const netMarketProceedsVnd =
    grossChinaRevenueVnd - stallCommissionVnd - marketEntryFeeVnd;

  // 3. Khấu trừ tỷ lệ hao hụt ngót nước & dạt trên hành trình 5-7 ngày
  const borderDelayPenalty =
    borderStatusScore < 0 ? Math.abs(borderStatusScore) * 0.012 : 0;
  const effectiveShrinkageRate = Number(
    (costParams.shrinkageAndSpoilageRate + borderDelayPenalty).toFixed(4)
  );
  const revenuePerExportedKgVnd = Math.round(
    netMarketProceedsVnd / (1 + effectiveShrinkageRate)
  );
  const shrinkageLossVnd = netMarketProceedsVnd - revenuePerExportedKgVnd;

  // 4. Khấu trừ thuế GTGT nông sản nhập khẩu TQ (9% trên giá khai báo CIF) + Logistics + Đóng gói + Biên kho
  // Riêng hàng C/Kem bóc múi nội địa/cấp đông có cấu trúc đóng gói tối giản hơn hàng tươi nguyên trái loại A/B
  const logisticsScale = grade === "C_kem" ? 0.58 : 1.0;

  const cnImportVatVnd = Math.round(
    grossChinaRevenueVnd * costParams.cifDeclaredRatio * costParams.cnImportVatRate
  );
  const vnDomesticTruckVnd = Math.round(
    costParams.vnDomesticTruckVndPerKg * logisticsScale
  );
  const borderAndCnTruckVnd = Math.round(
    costParams.borderAndCnTruckVndPerKg * logisticsScale
  );
  const packingAndLabVnd = Math.round(
    costParams.packingAndLabVndPerKg * logisticsScale
  );
  const warehouseMarginVnd = Math.round(
    costParams.warehouseMarginVndPerKg * (grade === "A" ? 1.0 : grade === "B" ? 0.85 : 0.6)
  );

  const totalSupplyChainDeductionsVnd =
    cnImportVatVnd +
    vnDomesticTruckVnd +
    borderAndCnTruckVnd +
    packingAndLabVnd +
    warehouseMarginVnd;

  const rawFairValue = Math.max(
    15000,
    revenuePerExportedKgVnd - totalSupplyChainDeductionsVnd
  );
  const fairValueWarehouseVnd = roundTo500(rawFairValue);
  const impliedFarmgateVnd = roundTo500(
    Math.max(12000, fairValueWarehouseVnd - costParams.farmToWarehouseDiffVndPerKg)
  );

  return {
    chinaPriceCnyPerKg: chinaWholesalePriceCnyPerKg,
    cnyVndRate,
    gradeAdjustmentFactor,
    effectiveChinaPriceCnyPerKg,
    grossChinaRevenueVnd,
    stallCommissionVnd,
    marketEntryFeeVnd,
    netMarketProceedsVnd,
    effectiveShrinkageRate,
    shrinkageLossVnd,
    revenuePerExportedKgVnd,
    cnImportVatVnd,
    vnDomesticTruckVnd,
    borderAndCnTruckVnd,
    packingAndLabVnd,
    warehouseMarginVnd,
    totalSupplyChainDeductionsVnd,
    fairValueWarehouseVnd,
    impliedFarmgateVnd,
  };
}

