"use client";

import { useState } from "react";
import {
  REGION_META,
  VARIETY_META,
  type GradeCode,
  type RegionCode,
  type VarietyCode,
} from "@/db/constants";
import type { EnrichedForecastBand } from "@/lib/queries";
import { ForecastBandChart } from "./ForecastBandChart";
import { DistrictWeatherGrid } from "./DistrictWeatherGrid";
import { CitationsVault } from "./CitationsVault";

interface DashboardProps {
  data: NonNullable<
    Awaited<
      ReturnType<typeof import("@/lib/queries").getLatestMarketDashboardData>
    >
  >;
}

const GRADE_SHORT_LABELS: Record<GradeCode, string> = {
  A: "Loại A",
  B: "Loại B",
  C_kem: "Hàng Xô / Kem",
};

const GRADE_FULL_LABELS: Record<GradeCode, string> = {
  A: "Loại A (Hàng tuyển xuất khẩu)",
  B: "Loại B (Hạng 2 xuất khẩu)",
  C_kem: "Hàng Xô / C / Bóc múi",
};

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function formatRangeK(min: number | null, max: number | null): string {
  if (!min || !max) return "--";
  return `${(min / 1000).toFixed(0)} – ${(max / 1000).toFixed(0)}.000đ`;
}

export function MarketDashboard({ data }: DashboardProps) {
  const [selectedRegion, setSelectedRegion] = useState<RegionCode>("mien_tay");
  const [selectedVariety, setSelectedVariety] =
    useState<VarietyCode>("monthong");
  const [selectedGrade, setSelectedGrade] = useState<GradeCode>("A");

  const {
    report,
    chinaPrices,
    vnPrices,
    forecasts,
    districtsWeather,
    localSupplyOutlooks,
    citations,
  } = data;

  const activePriceRow =
    vnPrices.find(
      (p) =>
        p.region === selectedRegion &&
        p.variety === selectedVariety &&
        p.grade === selectedGrade
    ) ?? vnPrices[0];

  const activeForecastBands: EnrichedForecastBand[] = forecasts.filter(
    (f) =>
      f.region === selectedRegion &&
      f.variety === selectedVariety &&
      f.grade === selectedGrade
  );

  const regionAllGrades = vnPrices.filter(
    (p) => p.region === selectedRegion && p.variety === selectedVariety
  );

  const selectForForecast = (
    region: RegionCode,
    variety: VarietyCode,
    grade: GradeCode = "A"
  ) => {
    setSelectedRegion(region);
    setSelectedVariety(variety);
    setSelectedGrade(grade);
    const el = document.getElementById("du-bao");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className="flex-1 bg-cream">
      {/* 1. HERO SECTION: BẢNG GIÁ CÁC LOẠI TRONG NGÀY HIỂN THỊ NGAY LẬP TỨC */}
      <section
        id="bang-gia"
        className="bg-primary text-white pt-24 sm:pt-28 pb-12 px-4 sm:px-6 relative overflow-hidden"
      >
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-[-60px] right-[-40px] w-72 h-72 rounded-full bg-secondary blur-3xl" />
          <div className="absolute bottom-[-60px] left-[-40px] w-56 h-56 rounded-full bg-white blur-3xl" />
        </div>

        <div className="container mx-auto max-w-6xl relative z-10 space-y-6">
          {/* Tiêu đề & Thời gian cập nhật */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-secondary mb-2.5">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                Bảng giá ngày {formatDateVi(report.reportDate)} • Cập nhật 1 lần/ngày
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-white">
                Giá Sầu Riêng Hôm Nay{" "}
                <span className="text-secondary">Theo Loại & Khu Vực</span>
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-1 max-w-3xl">
                {report.marketHeadline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-full bg-dark/55 border border-white/15 text-gray-100 tabular-nums">
                Tỷ giá: <strong className="text-secondary">1 CNY = {report.cnyVndRate.toLocaleString("vi-VN")}đ</strong>
              </span>
              <span className="px-3 py-1.5 rounded-full bg-dark/55 border border-white/15 text-gray-100">
                Cửa khẩu: <strong className="text-secondary">{report.borderStatusLabel}</strong>
              </span>
            </div>
          </div>

          {/* BẢNG GIÁ CHI TIẾT TRONG NGÀY CỦA CẢ 3 KHU VỰC × 2 GIỐNG (NGAY TRÊN HERO) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]).map(
              (reg) => {
                const rMeta = REGION_META[reg];
                const sampleRow = vnPrices.find(
                  (p) => p.region === reg && p.variety === "monthong" && p.grade === "A"
                );

                return (
                  <div
                    key={reg}
                    className="bg-white text-gray-800 rounded-2xl shadow-xl border-t-4 border-t-secondary overflow-hidden flex flex-col justify-between"
                  >
                    <div className="p-4 sm:p-5 space-y-4">
                      {/* Đầu thẻ Vùng */}
                      <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-3">
                        <div>
                          <h2 className="font-extrabold text-lg sm:text-xl text-dark">
                            {rMeta.name}
                          </h2>
                          <p className="text-xs text-gray-500">
                            {rMeta.provincesLabel}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                            sampleRow?.isInSeason
                              ? "bg-[#eef5eb] text-primary border border-primary/20"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {sampleRow?.isInSeason ? "Đang vào vụ" : "Trái vụ / Rải rác"}
                        </span>
                      </div>

                      {/* Khối giá từng giống: Monthong & Ri6 */}
                      {(["monthong", "ri6"] as VarietyCode[]).map((variety) => {
                        const rows = (["A", "B", "C_kem"] as GradeCode[])
                          .map((g) =>
                            vnPrices.find(
                              (p) =>
                                p.region === reg &&
                                p.variety === variety &&
                                p.grade === g
                            )
                          )
                          .filter(Boolean);

                        const gradeA = rows.find((r) => r?.grade === "A");

                        return (
                          <div
                            key={variety}
                            className="rounded-xl bg-cream/65 border border-primary/15 p-3"
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="font-extrabold text-sm text-primary">
                                {variety === "monthong"
                                  ? "Monthong (Sầu Thái)"
                                  : "Sầu riêng Ri6"}
                              </span>
                              <div className="flex items-center gap-2">
                                {gradeA && gradeA.changeVsPrevVnd !== 0 && (
                                  <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                                      gradeA.changeVsPrevVnd > 0
                                        ? "bg-[#dfeedb] text-primary"
                                        : "bg-[#fbe4e8] text-accent"
                                    }`}
                                  >
                                    {gradeA.changeVsPrevVnd > 0 ? "+" : ""}
                                    {(gradeA.changeVsPrevVnd / 1000).toFixed(1).replace(/\.0$/, "")}k
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => selectForForecast(reg, variety, "A")}
                                  className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                                >
                                  Xem dự báo →
                                </button>
                              </div>
                            </div>

                            <div className="divide-y divide-primary/10 text-xs tabular-nums">
                              {rows.map((r) => {
                                if (!r) return null;
                                return (
                                  <div
                                    key={r.grade}
                                    onClick={() =>
                                      selectForForecast(reg, variety, r.grade)
                                    }
                                    className="py-1.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-white/60 px-1 rounded transition-colors"
                                  >
                                    <span className="font-semibold text-gray-700">
                                      {GRADE_SHORT_LABELS[r.grade]}
                                    </span>
                                    <div className="text-right">
                                      <span
                                        className={`font-extrabold ${
                                          r.grade === "A"
                                            ? "text-dark text-sm"
                                            : "text-gray-800"
                                        }`}
                                      >
                                        Kho: {formatRangeK(r.warehousePriceMin, r.warehousePriceMax)}
                                      </span>
                                      <span className="text-gray-500 ml-2 hidden sm:inline">
                                        (Vườn: {formatRangeK(r.farmgatePriceMin, r.farmgatePriceMax)})
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-100 text-[11px] text-gray-500 flex justify-between items-center">
                      <span className="truncate">{sampleRow?.seasonNote}</span>
                      <span className="font-semibold text-gray-600 shrink-0 ml-2">
                        Đơn vị: đ/kg
                      </span>
                    </div>
                  </div>
                );
              }
            )}
          </div>

          {/* Thanh giá sỉ tham chiếu tại Chợ đầu mối Trung Quốc ngay cuối Hero */}
          <div className="glass-dark rounded-2xl p-4 sm:px-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-secondary">
                Giá Sỉ Tham Chiếu Tại Chợ Đầu Mối Trung Quốc Trong Ngày
              </div>
              <div className="text-[11px] text-gray-300">
                Đơn vị quy chuẩn: NDT/kg trái tịnh (1 cân TQ = 0,5 kg)
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {chinaPrices.map((cp) => {
                const vndAvg = Math.round(cp.priceCnyPerKgAvg * report.cnyVndRate);
                const shortMarket =
                  cp.marketCode === "jiangnan_gz"
                    ? "Chợ Giang Nam (Quảng Châu)"
                    : "Chợ Gia Hưng (Chiết Giang)";
                return (
                  <div
                    key={cp.id}
                    className="rounded-xl bg-white/10 border border-white/10 p-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-bold text-secondary">
                          {cp.originCountry === "VN"
                            ? cp.variety === "monthong"
                              ? "Monthong VN"
                              : "Ri6 VN"
                            : "Monthong Thái"}
                        </span>
                        <span className="text-gray-300">Loại {cp.grade}</span>
                      </div>
                      <div className="text-[11px] text-gray-300 truncate mt-0.5">
                        {shortMarket}
                      </div>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-white/10 tabular-nums">
                      <div className="text-sm font-extrabold text-white">
                        {cp.priceCnyPerKgMin} – {cp.priceCnyPerKgMax} NDT/kg
                      </div>
                      <div className="text-[11px] text-gray-300">
                        TB ~{vndAvg.toLocaleString("vi-VN")} đ/kg
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. PHẦN THÂN TRANG: KHUNG DỰ BÁO 3-5-7 NGÀY, THỜI TIẾT 18 HUYỆN & NGUỒN XÁC THỰC */}
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 space-y-12">
        {/* KHỐI DỰ BÁO 3 - 5 - 7 NGÀY */}
        <section id="du-bao" className="scroll-mt-24 space-y-6">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-cream px-3 py-1 rounded-full border border-primary/20 mb-2">
                  Dự báo xu hướng ngắn hạn
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-dark">
                  Khung Giá Dự Báo 3 – 5 – 7 Ngày Tới
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  Chọn khu vực, giống và phẩm cấp để xem biên độ giá dự kiến tại
                  kho thu mua trong các ngày tới.
                </p>
              </div>
            </div>

            {/* Bộ lọc 3 chiều: Khu vực - Giống - Phẩm cấp */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-cream/55 p-4 rounded-2xl border border-primary/10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                  Khu vực:
                </span>
                {(["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]).map(
                  (r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRegion(r)}
                      className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                        selectedRegion === r
                          ? "bg-primary text-white shadow-sm"
                          : "bg-white text-primary border border-primary/30 hover:bg-white/80"
                      }`}
                    >
                      {REGION_META[r].shortName}
                    </button>
                  )
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                  Giống:
                </span>
                {(["monthong", "ri6"] as VarietyCode[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVariety(v)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                      selectedVariety === v
                        ? "bg-secondary text-dark shadow-sm"
                        : "bg-white text-dark border border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {v === "monthong" ? "Monthong (Sầu Thái)" : "Ri6"}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                  Loại:
                </span>
                {(["A", "B", "C_kem"] as GradeCode[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGrade(g)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                      selectedGrade === g
                        ? "bg-dark text-white shadow-sm"
                        : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {GRADE_SHORT_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            {/* Biểu đồ + Các thẻ khung giá 3-5-7 ngày */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8">
                <ForecastBandChart
                  currentDate={report.reportDate}
                  currentPriceVnd={
                    activePriceRow.warehousePriceAvg ??
                    activePriceRow.fairValueWarehouseVnd
                  }
                  bands={activeForecastBands}
                  varietyLabel={VARIETY_META[selectedVariety].name}
                  regionLabel={REGION_META[selectedRegion].shortName}
                  gradeLabel={GRADE_FULL_LABELS[selectedGrade]}
                />
              </div>

              <div className="xl:col-span-4 space-y-3">
                <div className="bg-cream/65 rounded-2xl p-4 border border-primary/15">
                  <div className="text-xs font-bold uppercase text-primary mb-2.5">
                    Bảng số liệu dự báo ({REGION_META[selectedRegion].shortName} •{" "}
                    {selectedVariety === "monthong" ? "Monthong" : "Ri6"} •{" "}
                    {GRADE_SHORT_LABELS[selectedGrade]})
                  </div>
                  <div className="space-y-2.5">
                    {activeForecastBands
                      .slice()
                      .sort((a, b) => a.horizonDays - b.horizonDays)
                      .map((b) => (
                        <div
                          key={b.horizonDays}
                          className="bg-white rounded-xl p-3.5 border border-gray-100 shadow-xs"
                        >
                          <div className="flex justify-between items-center text-xs font-semibold text-gray-500 mb-1">
                            <span>
                              +{b.horizonDays} Ngày ({formatDateVi(b.targetDate)})
                            </span>
                            <span className="text-primary font-extrabold tabular-nums">
                              Trung tâm: {b.baseVnd.toLocaleString("vi-VN")}đ
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm font-bold text-dark tabular-nums">
                            <span>Thấp: {b.lowVnd.toLocaleString("vi-VN")}đ</span>
                            <span className="text-gray-300">—</span>
                            <span>Cao: {b.highVnd.toLocaleString("vi-VN")}đ</span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Điểm tin bối cảnh thị trường ngắn gọn, khách quan */}
                <div className="rounded-2xl bg-gray-50 border border-gray-200 p-4 space-y-2 text-xs text-gray-600 leading-relaxed">
                  <div className="font-bold text-dark text-sm">
                    Diễn biến thị trường ghi nhận trong ngày
                  </div>
                  <p>• {report.chinaArrivalSummary}</p>
                  <p>• {report.borderSummary}</p>
                  <p>• {report.thaiCompetitionSummary}</p>
                </div>
              </div>
            </div>

            {/* Bảng tóm tắt cả 3 Phẩm cấp của Khu vực & Giống đang xem */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-cream text-dark border-y border-primary/15 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-bold">Phẩm cấp</th>
                    <th className="py-3 px-4 font-bold text-right">
                      Giá Kho hôm nay (VNĐ/kg)
                    </th>
                    <th className="py-3 px-4 font-bold text-right">
                      Giá Vườn tham khảo
                    </th>
                    <th className="py-3 px-4 font-bold text-right">
                      Dự báo +3 Ngày
                    </th>
                    <th className="py-3 px-4 font-bold text-right">
                      Dự báo +5 Ngày
                    </th>
                    <th className="py-3 px-4 font-bold text-right">
                      Dự báo +7 Ngày
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {regionAllGrades.map((row) => {
                    const fc3 = forecasts.find(
                      (f) =>
                        f.region === row.region &&
                        f.variety === row.variety &&
                        f.grade === row.grade &&
                        f.horizonDays === 3
                    );
                    const fc5 = forecasts.find(
                      (f) =>
                        f.region === row.region &&
                        f.variety === row.variety &&
                        f.grade === row.grade &&
                        f.horizonDays === 5
                    );
                    const fc7 = forecasts.find(
                      (f) =>
                        f.region === row.region &&
                        f.variety === row.variety &&
                        f.grade === row.grade &&
                        f.horizonDays === 7
                    );
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedGrade(row.grade)}
                        className={`cursor-pointer transition-colors ${
                          selectedGrade === row.grade
                            ? "bg-cream/55 font-semibold"
                            : "hover:bg-gray-50"
                        }`}
                      >
                        <td className="py-3.5 px-4 text-dark font-bold">
                          {GRADE_FULL_LABELS[row.grade]}
                        </td>
                        <td className="py-3.5 px-4 text-right text-primary font-extrabold">
                          {row.warehousePriceMin && row.warehousePriceMax
                            ? `${row.warehousePriceMin.toLocaleString("vi-VN")} – ${row.warehousePriceMax.toLocaleString("vi-VN")}`
                            : "--"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-gray-700">
                          {row.farmgatePriceMin && row.farmgatePriceMax
                            ? `${row.farmgatePriceMin.toLocaleString("vi-VN")} – ${row.farmgatePriceMax.toLocaleString("vi-VN")}`
                            : "--"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-dark">
                          {fc3
                            ? `${(fc3.lowVnd / 1000).toFixed(0)}–${(
                                fc3.highVnd / 1000
                              ).toFixed(0)}k`
                            : "--"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-primary font-bold">
                          {fc5
                            ? `${(fc5.lowVnd / 1000).toFixed(0)}–${(
                                fc5.highVnd / 1000
                              ).toFixed(0)}k`
                            : "--"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-dark">
                          {fc7
                            ? `${(fc7.lowVnd / 1000).toFixed(0)}–${(
                                fc7.highVnd / 1000
                              ).toFixed(0)}k`
                            : "--"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 3. THỜI TIẾT 18 HUYỆN TRỌNG ĐIỂM & SẢN LƯỢNG ĐỊA PHƯƠNG */}
        <DistrictWeatherGrid
          districts={districtsWeather}
          localSupplyOutlooks={localSupplyOutlooks}
        />

        {/* 4. NGUỒN THÔNG TIN CÔNG KHAI CÓ THỂ XÁC THỰC */}
        <CitationsVault citations={citations} />
      </div>
    </main>
  );
}
