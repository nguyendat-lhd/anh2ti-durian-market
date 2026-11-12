export type RegionCode = "mien_tay" | "mien_dong" | "tay_nguyen";
export type VarietyCode = "monthong" | "ri6";
export type GradeCode = "A" | "B" | "C_kem";
export type SupplyCondition = "scarce" | "tight" | "normal" | "abundant" | "glut";
export type HarvestStage =
  | "off_season"
  | "early_harvest"
  | "peak_harvest"
  | "tail_harvest";
export type SourceCountry = "CN" | "VN" | "TH" | "GLOBAL";

export const REGION_META: Record<
  RegionCode,
  {
    name: string;
    shortName: string;
    provincesLabel: string;
    seasonSummary: string;
  }
> = {
  mien_tay: {
    name: "Miền Tây (ĐBSCL)",
    shortName: "Miền Tây",
    provincesLabel: "Tiền Giang, Bến Tre, Vĩnh Long, Cần Thơ",
    seasonSummary: "Nghịch vụ (T11 – T3) & Chính vụ (T3 – T5)",
  },
  mien_dong: {
    name: "Miền Đông Nam Bộ",
    shortName: "Miền Đông",
    provincesLabel: "Đồng Nai, Bình Phước, Tây Ninh, Đạ Huoai",
    seasonSummary: "Chính vụ (T4 – T7, rộ nhất T5 – T6)",
  },
  tay_nguyen: {
    name: "Tây Nguyên",
    shortName: "Tây Nguyên",
    provincesLabel: "Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông",
    seasonSummary: "Chính vụ (T7 – T10) & Vùng cao chín muộn (T9 – T11)",
  },
};

export const VARIETY_META: Record<
  VarietyCode,
  {
    name: string;
    cnName: string;
    specGradeA: string;
    specGradeB: string;
  }
> = {
  monthong: {
    name: "Monthong (Sầu Thái / Dona)",
    cnName: "越南金枕",
    specGradeA: "1,8 – 5,2 kg • ≥ 2,7 hộc tròn đều • Độ khô 75–80%",
    specGradeB: "2,0 – 2,5 hộc • Lệch khung nhẹ • Cơm đạt chuẩn xuất khẩu",
  },
  ri6: {
    name: "Ri6",
    cnName: "越南干尧",
    specGradeA: "1,8 – 5,0 kg • ≥ 2,5 hộc đều • Cơm vàng đậm, gai nguyên",
    specGradeB: "2,0 – 2,5 hộc • Eo nhẹ • Cơm đạt chuẩn",
  },
};

export const SUPPLY_CONDITION_META: Record<
  SupplyCondition,
  { label: string; badgeTone: "scarce" | "tight" | "normal" | "abundant" | "glut"; score: number }
> = {
  scarce: { label: "Khan hiếm / Vét vụ", badgeTone: "scarce", score: 1.5 },
  tight: { label: "Nguồn cung ít", badgeTone: "tight", score: 0.75 },
  normal: { label: "Nguồn cung ổn định", badgeTone: "normal", score: 0 },
  abundant: { label: "Vào vụ dồi dào", badgeTone: "abundant", score: -0.75 },
  glut: { label: "Chín rộ / Dồn hàng", badgeTone: "glut", score: -1.5 },
};

export const HARVEST_STAGE_LABELS: Record<HarvestStage, string> = {
  off_season: "Ngoài vụ chính / Dưỡng cây",
  early_harvest: "Đầu vụ / Cắt bói",
  peak_harvest: "Chính vụ thu rộ",
  tail_harvest: "Cuối vụ / Vét vườn",
};

export interface GrowingDistrictSeed {
  code: string;
  name: string;
  province: string;
  country: "VN" | "CN";
  region: RegionCode | "china_hub";
  lat: number;
  lon: number;
  acreageHa: number;
  annualTonsEst: number;
  regionWeight: number;
  activeMonths: number[]; // 1..12
  notes: string;
}

/**
 * 18 huyện/thị trồng sầu riêng trọng điểm nhất Việt Nam (chia đều 3 vùng)
 * + 2 trung tâm chợ đầu mối tiêu thụ lớn nhất Trung Quốc (Quảng Châu & Gia Hưng).
 */
export const GROWING_DISTRICTS_SEED: GrowingDistrictSeed[] = [
  // === MIỀN TÂY (6 địa bàn trọng điểm) ===
  {
    code: "tg_cai_lay",
    name: "Cai Lậy (Huyện & TX)",
    province: "Tiền Giang",
    country: "VN",
    region: "mien_tay",
    lat: 10.40,
    lon: 106.12,
    acreageHa: 11500,
    annualTonsEst: 175000,
    regionWeight: 0.32,
    activeMonths: [11, 12, 1, 2, 3, 4, 5],
    notes: "Thủ phủ sầu riêng lớn nhất ĐBSCL (cù lao Ngũ Hiệp, Tam Bình, Phú An); mạnh cả nghịch vụ lẫn chính vụ.",
  },
  {
    code: "tg_cai_be",
    name: "Cái Bè",
    province: "Tiền Giang",
    country: "VN",
    region: "mien_tay",
    lat: 10.35,
    lon: 105.94,
    acreageHa: 7800,
    annualTonsEst: 110000,
    regionWeight: 0.24,
    activeMonths: [11, 12, 1, 2, 3, 4, 5],
    notes: "Vùng chuyên canh lớn thứ 2 Tiền Giang, tập trung nhiều kho đóng gói xuất khẩu dọc QL1A.",
  },
  {
    code: "bt_cho_lach",
    name: "Chợ Lách",
    province: "Bến Tre",
    country: "VN",
    region: "mien_tay",
    lat: 10.26,
    lon: 106.13,
    acreageHa: 3600,
    annualTonsEst: 45000,
    regionWeight: 0.15,
    activeMonths: [11, 12, 1, 2, 3, 4, 5],
    notes: "Cái nôi sầu riêng Cái Mơn & Ri6 chất lượng cao ven sông Cổ Chiên – Hàm Luông.",
  },
  {
    code: "bt_chau_thanh",
    name: "Châu Thành (Sông Tiền)",
    province: "Bến Tre – Tiền Giang",
    country: "VN",
    region: "mien_tay",
    lat: 10.30,
    lon: 106.30,
    acreageHa: 3200,
    annualTonsEst: 38000,
    regionWeight: 0.11,
    activeMonths: [11, 12, 1, 2, 3, 4, 5],
    notes: "Cụm vùng trồng ven sông Tiền, cần theo dõi sát mưa trái mùa và độ mặn mùa khô.",
  },
  {
    code: "vl_vung_liem",
    name: "Vũng Liêm – Long Hồ",
    province: "Vĩnh Long",
    country: "VN",
    region: "mien_tay",
    lat: 10.15,
    lon: 106.18,
    acreageHa: 3100,
    annualTonsEst: 36000,
    regionWeight: 0.10,
    activeMonths: [11, 12, 1, 2, 3, 4, 5],
    notes: "Vùng cù lao chuyên xử lý ra hoa rải vụ Ri6 và Monthong.",
  },
  {
    code: "ct_phong_dien",
    name: "Phong Điền",
    province: "Cần Thơ",
    country: "VN",
    region: "mien_tay",
    lat: 9.99,
    lon: 105.67,
    acreageHa: 2600,
    annualTonsEst: 30000,
    regionWeight: 0.08,
    activeMonths: [3, 4, 5, 6, 11, 12],
    notes: "Vùng trồng sầu riêng tập trung phía Tây sông Hậu.",
  },

  // === MIỀN ĐÔNG NAM BỘ & NAM LÂM ĐỒNG SỚM (6 địa bàn trọng điểm) ===
  {
    code: "dn_long_khanh",
    name: "TP. Long Khánh",
    province: "Đồng Nai",
    country: "VN",
    region: "mien_dong",
    lat: 10.93,
    lon: 107.24,
    acreageHa: 4500,
    annualTonsEst: 48000,
    regionWeight: 0.22,
    activeMonths: [4, 5, 6, 7],
    notes: "Trung tâm sầu riêng đất đỏ bazan Đông Nam Bộ, nhiều mã vùng trồng xuất khẩu.",
  },
  {
    code: "dn_xuan_loc_cam_my",
    name: "Xuân Lộc – Cẩm Mỹ",
    province: "Đồng Nai",
    country: "VN",
    region: "mien_dong",
    lat: 10.88,
    lon: 107.41,
    acreageHa: 4800,
    annualTonsEst: 46000,
    regionWeight: 0.20,
    activeMonths: [4, 5, 6, 7],
    notes: "Vùng chuyên canh Dona (Monthong) và Ri6 quy mô trang trại lớn.",
  },
  {
    code: "dn_tan_phu",
    name: "Tân Phú",
    province: "Đồng Nai",
    country: "VN",
    region: "mien_dong",
    lat: 11.27,
    lon: 107.43,
    acreageHa: 3200,
    annualTonsEst: 30000,
    regionWeight: 0.14,
    activeMonths: [5, 6, 7],
    notes: "Cửa ngõ chuyển tiếp từ Đông Nam Bộ lên Nam Tây Nguyên.",
  },
  {
    code: "bp_bu_dang",
    name: "Bù Đăng",
    province: "Bình Phước",
    country: "VN",
    region: "mien_dong",
    lat: 11.81,
    lon: 107.25,
    acreageHa: 3100,
    annualTonsEst: 28000,
    regionWeight: 0.14,
    activeMonths: [5, 6, 7],
    notes: "Địa bàn có diện tích sầu riêng lớn nhất tỉnh Bình Phước.",
  },
  {
    code: "bp_loc_ninh_phu_rieng",
    name: "Lộc Ninh – Phú Riềng",
    province: "Bình Phước",
    country: "VN",
    region: "mien_dong",
    lat: 11.83,
    lon: 106.59,
    acreageHa: 2500,
    annualTonsEst: 22000,
    regionWeight: 0.10,
    activeMonths: [4, 5, 6, 7],
    notes: "Tập trung nhiều hợp tác xã và nông trại lớn đạt chuẩn GACC.",
  },
  {
    code: "ld_da_huoai",
    name: "Đạ Huoai",
    province: "Lâm Đồng (Chân đèo)",
    country: "VN",
    region: "mien_dong",
    lat: 11.40,
    lon: 107.63,
    acreageHa: 6200,
    annualTonsEst: 60000,
    regionWeight: 0.20,
    activeMonths: [4, 5, 6, 7],
    notes: "Thủ phủ sầu riêng phía Nam Lâm Đồng, tiểu khí hậu nóng ẩm nên thu hoạch sớm cùng nhịp Miền Đông.",
  },

  // === TÂY NGUYÊN (6 địa bàn trọng điểm phân tầng độ cao) ===
  {
    code: "dl_krong_pac",
    name: "Krông Pắc",
    province: "Đắk Lắk",
    country: "VN",
    region: "tay_nguyen",
    lat: 12.70,
    lon: 108.38,
    acreageHa: 8500,
    annualTonsEst: 95000,
    regionWeight: 0.30,
    activeMonths: [7, 8, 9, 10],
    notes: "Thủ phủ sầu riêng xuất khẩu lớn nhất Tây Nguyên, tâm điểm giao dịch của hàng trăm kho lớn.",
  },
  {
    code: "dl_cu_mgar",
    name: "Cư M'gar",
    province: "Đắk Lắk",
    country: "VN",
    region: "tay_nguyen",
    lat: 12.86,
    lon: 108.08,
    acreageHa: 6200,
    annualTonsEst: 58000,
    regionWeight: 0.18,
    activeMonths: [7, 8, 9, 10],
    notes: "Vùng chuyên canh đất đỏ bazan trọng điểm phía Bắc Buôn Ma Thuột.",
  },
  {
    code: "dl_krong_nang_buon_ho",
    name: "Krông Năng – TX. Buôn Hồ",
    province: "Đắk Lắk",
    country: "VN",
    region: "tay_nguyen",
    lat: 12.96,
    lon: 108.35,
    acreageHa: 7500,
    annualTonsEst: 55000,
    regionWeight: 0.15,
    activeMonths: [8, 9, 10],
    notes: "Địa hình cao hơn Krông Pắc nên thường thu hoạch lùi sau khoảng 2–3 tuần.",
  },
  {
    code: "ld_di_linh_bao_lam",
    name: "Di Linh – Bảo Lâm",
    province: "Lâm Đồng (Vùng cao)",
    country: "VN",
    region: "tay_nguyen",
    lat: 11.58,
    lon: 108.07,
    acreageHa: 10500,
    annualTonsEst: 85000,
    regionWeight: 0.17,
    activeMonths: [8, 9, 10, 11],
    notes: "Khí hậu cao nguyên mát lạnh giúp sầu riêng chín muộn nhất Tây Nguyên (kéo dài tới tháng 11).",
  },
  {
    code: "gl_chu_prong_chu_se",
    name: "Chư Prông – Chư Sê",
    province: "Gia Lai",
    country: "VN",
    region: "tay_nguyen",
    lat: 13.65,
    lon: 107.95,
    acreageHa: 5200,
    annualTonsEst: 40000,
    regionWeight: 0.10,
    activeMonths: [7, 8, 9, 10],
    notes: "Vùng chuyên canh Monthong tăng trưởng nhanh tại Bắc Tây Nguyên.",
  },
  {
    code: "dno_dak_rlap_gia_nghia",
    name: "Đắk R'Lấp – Gia Nghĩa",
    province: "Đắk Nông",
    country: "VN",
    region: "tay_nguyen",
    lat: 11.99,
    lon: 107.55,
    acreageHa: 5500,
    annualTonsEst: 42000,
    regionWeight: 0.10,
    activeMonths: [7, 8, 9, 10, 11],
    notes: "Cụm vùng trồng Nam Tây Nguyên có biên độ mưa mùa thu khá cao.",
  },

  // === 2 TRUNG TÂM CHỢ ĐẦU MỐI TIÊU THỤ TRUNG QUỐC ===
  {
    code: "cn_guangzhou_jiangnan",
    name: "Quảng Châu (Chợ Giang Nam)",
    province: "Quảng Đông, TQ",
    country: "CN",
    region: "china_hub",
    lat: 23.13,
    lon: 113.26,
    acreageHa: 0,
    annualTonsEst: 0,
    regionWeight: 0.65,
    activeMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    notes: "Đầu mối điều tiết ~65% lượng sầu riêng nhập khẩu đường bộ & đường biển tại Hoa Nam.",
  },
  {
    code: "cn_jiaxing_market",
    name: "Gia Hưng (Chợ Hải Quảng Hưng)",
    province: "Chiết Giang, TQ",
    country: "CN",
    region: "china_hub",
    lat: 30.75,
    lon: 120.75,
    acreageHa: 0,
    annualTonsEst: 0,
    regionWeight: 0.35,
    activeMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    notes: "Trung tâm phân phối trái cây cao cấp lớn nhất Hoa Đông (Thượng Hải – Giang Tô – Chiết Giang).",
  },
];

export interface RegionCostSeed {
  region: RegionCode;
  netFruitKgPerCont: number;
  packingAndLabVndPerKg: number;
  vnDomesticTruckVndPerKg: number;
  borderAndCnTruckVndPerKg: number;
  cnImportVatRate: number; // 0.09 (9% agricultural VAT on declared CIF)
  cifDeclaredRatio: number; // Ratio of wholesale value declared as CIF (~0.54)
  marketEntryFeeVndPerKg: number;
  stallCommissionRate: number; // 0.04 (4%)
  shrinkageAndSpoilageRate: number; // 0.06 (6%)
  warehouseMarginVndPerKg: number;
  farmToWarehouseDiffVndPerKg: number;
}

export const DEFAULT_COST_PARAMETERS: RegionCostSeed[] = [
  {
    region: "mien_tay",
    netFruitKgPerCont: 17800,
    packingAndLabVndPerKg: 6800, // ~121tr/cont (thùng carton 5-7 lớp, pre-cooling, nhân công, test Cadimi/Vàng O)
    vnDomesticTruckVndPerKg: 6100, // ~108tr/cont (Tiền Giang -> Hữu Nghị Lạng Sơn)
    borderAndCnTruckVndPerKg: 3700, // ~66tr/cont (Thông quan 2 đầu + xe lạnh Bằng Tường -> Quảng Châu)
    cnImportVatRate: 0.09,
    cifDeclaredRatio: 0.54,
    marketEntryFeeVndPerKg: 900, // ~16tr/cont (Phí vào chợ Giang Nam, sang xe nhỏ, bốc xếp)
    stallCommissionRate: 0.04,
    shrinkageAndSpoilageRate: 0.06,
    warehouseMarginVndPerKg: 6000, // ~107tr/cont (Vốn lưu động & bù rủi ro 6 ngày trên đường)
    farmToWarehouseDiffVndPerKg: 4000, // Chênh lệch công cắt & xe trung chuyển từ vườn về kho
  },
  {
    region: "mien_dong",
    netFruitKgPerCont: 17800,
    packingAndLabVndPerKg: 6600,
    vnDomesticTruckVndPerKg: 5500, // ~98tr/cont (Đồng Nai / Bình Phước -> Hữu Nghị)
    borderAndCnTruckVndPerKg: 3700,
    cnImportVatRate: 0.09,
    cifDeclaredRatio: 0.54,
    marketEntryFeeVndPerKg: 900,
    stallCommissionRate: 0.04,
    shrinkageAndSpoilageRate: 0.058,
    warehouseMarginVndPerKg: 6000,
    farmToWarehouseDiffVndPerKg: 4000,
  },
  {
    region: "tay_nguyen",
    netFruitKgPerCont: 17800,
    packingAndLabVndPerKg: 6600,
    vnDomesticTruckVndPerKg: 4900, // ~87tr/cont (Đắk Lắk / Lâm Đồng -> Hữu Nghị)
    borderAndCnTruckVndPerKg: 3700,
    cnImportVatRate: 0.09,
    cifDeclaredRatio: 0.54,
    marketEntryFeeVndPerKg: 900,
    stallCommissionRate: 0.04,
    shrinkageAndSpoilageRate: 0.055,
    warehouseMarginVndPerKg: 6000,
    farmToWarehouseDiffVndPerKg: 4000,
  },
];

