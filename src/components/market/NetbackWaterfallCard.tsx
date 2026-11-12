"use client";

import { REGION_META, VARIETY_META, type RegionCode, type VarietyCode } from "@/db/constants";
import type { EnrichedRegionalPrice } from "@/lib/queries";

interface ChinaQuoteRow {
  id: number;
  marketCode: string;
  marketName: string;
  originCountry: string;
  variety: string;
  grade: string;
  rawQuoteText: string;
  priceCnyPerKgMin: number;
  priceCnyPerKgAvg: number;
  priceCnyPerKgMax: number;
  change3dCnyPerKg: number;
  qualityAndMovementNote: string;
}

interface Props {
  selectedRegion: RegionCode;
  selectedVariety: VarietyCode;
  cnyVndRate: number;
  chinaPrices: ChinaQuoteRow[];
  gradeAPriceRow: EnrichedRegionalPrice;
}

export function NetbackWaterfallCard({
  selectedRegion,
  selectedVariety,
  cnyVndRate,
  chinaPrices,
  gradeAPriceRow,
}: Props) {
  const nb = gradeAPriceRow.netback;
  const regionMeta = REGION_META[selectedRegion];
  const varietyMeta = VARIETY_META[selectedVariety];

  const steps = [
    {
      title: `1. Giá bán sỉ bình quân tại Chợ TQ (${nb.effectiveChinaPriceCnyPerKg} NDT/kg × ${cnyVndRate.toLocaleString("vi-VN")}đ)`,
      sub: "Tham chiếu bình quân gia quyền Chợ Giang Nam (65%) & Chợ Gia Hưng (35%) sau trừ bì thùng carton",
      amountVnd: nb.grossChinaRevenueVnd,
      type: "positive" as const,
    },
    {
      title: "2. Hoa hồng đại lý sạp bán hộ (4%) & Phí vào cổng chợ / sang xe nhỏ",
      sub: "Thông lệ sạp chợ đầu mối Giang Nam (档口代销佣金 3–5% + 入场费)",
      amountVnd: -(nb.stallCommissionVnd + nb.marketEntryFeeVnd),
      type: "deduct" as const,
    },
    {
      title: `3. Khấu trừ hao hụt ngót nước & rủi ro trái dạt (${(nb.effectiveShrinkageRate * 100).toFixed(1)}%)`,
      sub: "Chạy cont lạnh thông gió 35% trong 5–7 ngày làm ngót cân tự nhiên + tỷ lệ khui thùng lỗi",
      amountVnd: -nb.shrinkageLossVnd,
      type: "deduct" as const,
    },
    {
      title: "4. Thuế GTGT nông sản nhập khẩu tại Hải quan Trung Quốc (VAT 9%)",
      sub: "Thuế nhập khẩu = 0% nhờ C/O Form E (ACFTA); Hải quan TQ thu 9% VAT trên giá khai báo CIF",
      amountVnd: -nb.cnImportVatVnd,
      type: "deduct" as const,
    },
    {
      title: `5. Cước xe Cont lạnh 40RF (${regionMeta.shortName} → Hữu Nghị) & Xe lạnh sang Quảng Châu`,
      sub: `Nội địa VN: ${nb.vnDomesticTruckVnd.toLocaleString("vi-VN")}đ/kg + Thông quan 2 đầu & chặng Bằng Tường – Quảng Châu: ${nb.borderAndCnTruckVnd.toLocaleString("vi-VN")}đ/kg`,
      amountVnd: -(nb.vnDomesticTruckVnd + nb.borderAndCnTruckVnd),
      type: "deduct" as const,
    },
    {
      title: "6. Đóng gói thùng carton chịu lực, nhân công, làm mát & Kiểm nghiệm Cadimi / Vàng O",
      sub: "Quy chuẩn 1 container ~17,8 tấn trái tịnh (~1.000 thùng), xét nghiệm tại phòng lab ISO/IEC 17025 được GACC chỉ định",
      amountVnd: -nb.packingAndLabVnd,
      type: "deduct" as const,
    },
    {
      title: "7. Biên lợi nhuận định mức & dự phòng vốn lưu động của kho đóng gói",
      sub: "Bù đắp chi phí ứng vốn (3–4 tỷ đồng/cont) và rủi ro biến động giá trong 6 ngày hàng đi đường",
      amountVnd: -nb.warehouseMarginVnd,
      type: "deduct" as const,
    },
  ];

  return (
    <section id="netback" className="scroll-mt-24">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
        <div className="bg-dark text-white px-6 py-6 sm:px-8 border-b-4 border-secondary flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-secondary bg-white/10 px-3 py-1 rounded-full mb-2">
              Nền tảng đối chiếu khách quan Mua – Bán
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Cầu Nối Định Giá Ngược: Chợ Trung Quốc → Kho {regionMeta.shortName}
            </h2>
            <p className="text-gray-300 text-sm mt-1">
              Bóc tách chi phí thực tế 1 Container lạnh 40RF (~17,8 tấn trái tịnh) cho{" "}
              <strong className="text-secondary">{varietyMeta.name} — Loại A</strong>
            </p>
          </div>
          <div className="bg-white/10 rounded-xl px-4 py-3 border border-white/15 shrink-0">
            <div className="text-xs text-gray-300">Giá Hòa Vốn Tại Kho ({regionMeta.shortName})</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-secondary tabular-nums">
              {nb.fairValueWarehouseVnd.toLocaleString("vi-VN")} đ/kg
            </div>
            <div className="text-xs text-gray-300 mt-0.5 tabular-nums">
              Quy chiếu tại vườn ước tính: ~{nb.impliedFarmgateVnd.toLocaleString("vi-VN")} đ/kg
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-12 gap-8">
          {/* Cột trái: Bảng giá chợ sỉ Trung Quốc hôm nay */}
          <div className="xl:col-span-5 flex flex-col">
            <h3 className="font-bold text-dark text-lg mb-3">
              Bảng Giá Sỉ Mở Cont Tại Trung Quốc Hôm Nay
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Đã chuẩn hóa từ đơn vị thùng/cân Trung Quốc (<code className="bg-cream px-1 py-0.5 rounded text-dark">1 斤 = 0,5 kg</code>) sang <strong>NDT/kg trái tịnh</strong> và quy đổi theo tỷ giá <strong>1 CNY = {cnyVndRate.toLocaleString("vi-VN")} VNĐ</strong>.
            </p>

            <div className="space-y-3 flex-1">
              {chinaPrices.map((cp) => {
                const isSelectedVar =
                  cp.originCountry === "VN" && cp.variety === selectedVariety;
                const vndAvg = Math.round(cp.priceCnyPerKgAvg * cnyVndRate);
                return (
                  <div
                    key={cp.id}
                    className={`rounded-xl p-4 border transition ${
                      isSelectedVar
                        ? "bg-cream/65 border-primary/40 shadow-sm"
                        : "bg-gray-50/80 border-gray-200/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              cp.originCountry === "VN"
                                ? "bg-primary text-white"
                                : "bg-gray-700 text-white"
                            }`}
                          >
                            {cp.originCountry === "VN" ? "Hàng Việt Nam" : "Đối thủ Thái Lan"}
                          </span>
                          <span className="text-xs font-bold text-dark">
                            {cp.variety === "monthong" ? "Monthong (金枕)" : "Ri6 (干尧)"} • Loại {cp.grade}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-gray-600 mt-1">
                          {cp.marketName}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-dark text-base tabular-nums">
                          {cp.priceCnyPerKgMin} – {cp.priceCnyPerKgMax} NDT/kg
                        </div>
                        <div className="text-xs font-bold text-primary tabular-nums">
                          TB: {cp.priceCnyPerKgAvg} NDT (~{vndAvg.toLocaleString("vi-VN")}đ)
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-gray-200/70 flex items-center justify-between gap-2 text-xs text-gray-600">
                      <span>Báo giá gốc: {cp.rawQuoteText}</span>
                      <span
                        className={`font-bold tabular-nums shrink-0 ${
                          cp.change3dCnyPerKg > 0
                            ? "text-primary"
                            : cp.change3dCnyPerKg < 0
                            ? "text-accent"
                            : "text-gray-500"
                        }`}
                      >
                        3N: {cp.change3dCnyPerKg >= 0 ? "+" : ""}
                        {cp.change3dCnyPerKg} NDT
                      </span>
                    </div>
                    {cp.qualityAndMovementNote && (
                      <p className="text-xs text-gray-500 mt-1.5 italic">
                        “{cp.qualityAndMovementNote}”
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cột phải: Thác khấu trừ chi phí Netback */}
          <div className="xl:col-span-7">
            <h3 className="font-bold text-dark text-lg mb-3">
              Bóc Tách Từng Khoản Trừ Ngược Về Kho {regionMeta.shortName} (VNĐ/kg)
            </h3>
            <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
              {steps.map((s, idx) => (
                <div
                  key={idx}
                  className="p-3.5 sm:px-5 flex items-center justify-between gap-4 bg-white hover:bg-cream/30 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-dark">{s.title}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{s.sub}</div>
                  </div>
                  <div
                    className={`font-bold text-sm sm:text-base tabular-nums shrink-0 ${
                      s.type === "positive" ? "text-primary" : "text-accent"
                    }`}
                  >
                    {s.amountVnd >= 0 ? "" : "− "}
                    {Math.abs(s.amountVnd).toLocaleString("vi-VN")} đ
                  </div>
                </div>
              ))}

              {/* Dòng kết luận đối chiếu */}
              <div className="p-4 sm:px-5 bg-cream/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-extrabold text-dark text-base">
                    = GIÁ HÒA VỐN HỢP LÝ TẠI KHO {regionMeta.shortName.toUpperCase()} (P_Fair)
                  </div>
                  <div className="text-xs text-gray-600">
                    Đối chiếu với Giá Kho thực tế hôm nay:{" "}
                    <strong className="text-dark tabular-nums">
                      {gradeAPriceRow.warehousePriceAvg
                        ? `${gradeAPriceRow.warehousePriceAvg.toLocaleString("vi-VN")} đ/kg`
                        : "Đang trái vụ"}
                    </strong>
                    {gradeAPriceRow.spreadWarehouseVnd !== null && (
                      <span className="ml-1.5">
                        (Chênh lệch Spread:{" "}
                        <strong
                          className={
                            gradeAPriceRow.spreadWarehouseVnd >= 0
                              ? "text-primary"
                              : "text-accent"
                          }
                        >
                          {gradeAPriceRow.spreadWarehouseVnd >= 0 ? "+" : ""}
                          {gradeAPriceRow.spreadWarehouseVnd.toLocaleString("vi-VN")} đ/kg
                        </strong>
                        )
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-primary tabular-nums shrink-0">
                  {nb.fairValueWarehouseVnd.toLocaleString("vi-VN")} đ/kg
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

