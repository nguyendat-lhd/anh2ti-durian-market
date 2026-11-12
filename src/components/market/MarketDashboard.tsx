"use client";

import { useState } from "react";
import Link from "next/link";
import {
  REGION_META,
  VARIETY_META,
  type GradeCode,
  type RegionCode,
  type VarietyCode,
} from "@/db/constants";
import type {
  EnrichedDistrictWeather,
  EnrichedForecastBand,
  EnrichedRegionalPrice,
} from "@/lib/queries";
import { ForecastBandChart } from "./ForecastBandChart";
import { NetbackWaterfallCard } from "./NetbackWaterfallCard";
import { DistrictWeatherGrid } from "./DistrictWeatherGrid";
import { CitationsVault } from "./CitationsVault";

interface DashboardProps {
  data: NonNullable<
    Awaited<ReturnType<typeof import("@/lib/queries").getLatestMarketDashboardData>>
  >;
}

const GRADE_LABELS: Record<GradeCode, string> = {
  A: "Loại A (Chuẩn xuất khẩu VIP)",
  B: "Loại B (Hạng 2 xuất khẩu)",
  C_kem: "Loại C / Hàng Xô / Bóc múi",
};

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function MarketDashboard({ data }: DashboardProps) {
  const [selectedVariety, setSelectedVariety] = useState<VarietyCode>("monthong");
  const [selectedRegion, setSelectedRegion] = useState<RegionCode>("mien_tay");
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

  const gradeARowForSelected =
    vnPrices.find(
      (p) =>
        p.region === selectedRegion &&
        p.variety === selectedVariety &&
        p.grade === "A"
    ) ?? activePriceRow;

  const activeForecastBands: EnrichedForecastBand[] = forecasts.filter(
    (f) =>
      f.region === selectedRegion &&
      f.variety === selectedVariety &&
      f.grade === selectedGrade
  );

  const regionAllGrades = vnPrices.filter(
    (p) => p.region === selectedRegion && p.variety === selectedVariety
  );

  const fiveDayDrivers =
    activeForecastBands.find((b) => b.horizonDays === 5)?.drivers ?? [];

  return (
    <main className="flex-1 bg-cream">
      {/* 1. HERO MARKET BANNER — Đồng bộ chuẩn trang con của anh2ti-portal */}
      <section className="bg-primary text-white pt-28 sm:pt-32 pb-20 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute top-[-60px] right-[-40px] w-72 h-72 rounded-full bg-secondary blur-3xl" />
          <div className="absolute bottom-[-60px] left-[-40px] w-56 h-56 rounded-full bg-white blur-3xl" />
        </div>

        <div className="container mx-auto max-w-6xl relative z-10">
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs sm:text-sm font-semibold text-secondary">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              Bản tin ngày {formatDateVi(report.reportDate)} • Cập nhật 1 lần/ngày
            </span>
            <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-dark/50 border border-white/15 text-xs text-gray-200">
              Đối chiếu {citations.length} nguồn Trung Quốc – Việt Nam – Thái Lan
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-white max-w-4xl">
            Dự Báo & Đối Chiếu Giá{" "}
            <span className="text-secondary">Sầu Riêng</span> Việt Nam
          </h1>
          <p className="text-base sm:text-lg font-semibold text-secondary mt-3 max-w-4xl">
            {report.marketHeadline}
          </p>
          <p className="text-sm sm:text-base text-white/85 mt-2 max-w-4xl leading-relaxed">
            {report.executiveSummary}
          </p>

          {/* Thanh thông số vĩ mô nhanh */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
            <div className="glass-dark rounded-xl p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-gray-300">
                Tỷ giá quy đổi tham chiếu
              </div>
              <div className="text-lg font-extrabold text-secondary tabular-nums mt-0.5">
                1 CNY = {report.cnyVndRate.toLocaleString("vi-VN")} VNĐ
              </div>
              <div className="text-xs text-gray-300 mt-0.5">
                Áp dụng tính giá hòa vốn xuất khẩu chính ngạch
              </div>
            </div>

            <div className="glass-dark rounded-xl p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-gray-300">
                Cửa khẩu Hữu Nghị & Tân Thanh
              </div>
              <div className="text-base font-bold text-white mt-0.5">
                {report.borderStatusLabel}
              </div>
              <div className="text-xs text-gray-300 mt-0.5 line-clamp-2">
                {report.borderSummary}
              </div>
            </div>

            <div className="glass-dark rounded-xl p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-gray-300">
                Cạnh tranh mùa vụ Thái Lan
              </div>
              <div className="text-base font-bold text-white mt-0.5">
                Điểm cung đối thủ:{" "}
                <span className="text-secondary tabular-nums">
                  {report.thaiCompetitionScore >= 0 ? "+" : ""}
                  {report.thaiCompetitionScore}
                </span>
              </div>
              <div className="text-xs text-gray-300 mt-0.5 line-clamp-2">
                {report.thaiCompetitionSummary}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KHỐI THẺ NỔI (-mt-10) CHỌN GIỐNG & SO SÁNH 3 KHU VỰC */}
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl -mt-10 relative z-20 space-y-12 pb-8">
        <section id="du-bao" className="scroll-mt-24 space-y-6">
          {/* Thanh chọn Giống (Monthong vs Ri6) */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-dark mr-1">
                Chọn giống sầu riêng:
              </span>
              {(["monthong", "ri6"] as VarietyCode[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setSelectedVariety(v)}
                  className={`px-5 py-2.5 rounded-full text-sm font-bold transition cursor-pointer ${
                    selectedVariety === v
                      ? "bg-primary text-white shadow-md"
                      : "bg-cream text-primary border border-primary/30 hover:bg-[#e7ead0]"
                  }`}
                >
                  {VARIETY_META[v].name} ({VARIETY_META[v].cnName})
                </button>
              ))}
            </div>
            <div className="text-xs text-gray-500">
              Quy chuẩn Loại A: <strong className="text-dark">{VARIETY_META[selectedVariety].specGradeA}</strong>
            </div>
          </div>

          {/* 3 Thẻ Khu vực (Miền Tây - Miền Đông - Tây Nguyên) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {(["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]).map(
              (reg) => {
                const isSelected = selectedRegion === reg;
                const rMeta = REGION_META[reg];
                const rowA = vnPrices.find(
                  (p) =>
                    p.region === reg &&
                    p.variety === selectedVariety &&
                    p.grade === "A"
                );
                const rowB = vnPrices.find(
                  (p) =>
                    p.region === reg &&
                    p.variety === selectedVariety &&
                    p.grade === "B"
                );
                const fc5d = forecasts.find(
                  (f) =>
                    f.region === reg &&
                    f.variety === selectedVariety &&
                    f.grade === "A" &&
                    f.horizonDays === 5
                );

                return (
                  <div
                    key={reg}
                    onClick={() => setSelectedRegion(reg)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedRegion(reg);
                    }}
                    className={`rounded-2xl p-6 transition-all cursor-pointer border-t-4 flex flex-col justify-between ${
                      isSelected
                        ? "bg-white shadow-2xl border-t-secondary ring-2 ring-primary/30 -translate-y-1"
                        : "bg-white/95 shadow-md border-t-primary hover:shadow-xl"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h2 className="font-extrabold text-xl text-dark">
                            {rMeta.name}
                          </h2>
                          <p className="text-xs text-gray-500">
                            {rMeta.provincesLabel}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                            rowA?.isInSeason
                              ? "bg-[#eef5eb] text-primary border border-primary/20"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {rowA?.isInSeason ? "Đang có thu hoạch" : "Trái vụ / Rải rác"}
                        </span>
                      </div>

                      <p className="text-xs text-gray-600 mb-4 line-clamp-1">
                        {rowA?.seasonNote}
                      </p>

                      {/* Giá Kho Loại A */}
                      <div className="bg-cream/65 rounded-xl p-3.5 mb-3">
                        <div className="flex items-center justify-between text-xs text-gray-600">
                          <span className="font-semibold">
                            Loại A tại kho ({rowA?.verifiedSourceCount ?? 3} nguồn)
                          </span>
                          {rowA && rowA.changeVsPrevVnd !== 0 ? (
                            <span
                              className={`font-bold px-2 py-0.5 rounded-full tabular-nums ${
                                rowA.changeVsPrevVnd > 0
                                  ? "bg-[#e3f1dd] text-primary"
                                  : "bg-[#fbe6ea] text-accent"
                              }`}
                            >
                              {rowA.changeVsPrevVnd > 0 ? "+" : ""}
                              {rowA.changeVsPrevVnd.toLocaleString("vi-VN")}đ
                            </span>
                          ) : (
                            <span className="text-gray-500 font-medium">Đi ngang</span>
                          )}
                        </div>
                        <div className="text-2xl font-extrabold text-primary tabular-nums mt-1">
                          {rowA?.warehousePriceMin && rowA?.warehousePriceMax
                            ? `${(rowA.warehousePriceMin / 1000).toFixed(0)} – ${(
                                rowA.warehousePriceMax / 1000
                              ).toFixed(0)}.000 đ/kg`
                            : "Chưa có giao dịch rộ"}
                        </div>
                        <div className="text-xs text-gray-600 mt-1 tabular-nums flex justify-between">
                          <span>
                            Tại vườn:{" "}
                            <strong>
                              {rowA?.farmgatePriceMin && rowA?.farmgatePriceMax
                                ? `${(rowA.farmgatePriceMin / 1000).toFixed(0)}–${(
                                    rowA.farmgatePriceMax / 1000
                                  ).toFixed(0)}k`
                                : "--"}
                            </strong>
                          </span>
                          <span>
                            Loại B kho:{" "}
                            <strong>
                              {rowB?.warehousePriceMin && rowB?.warehousePriceMax
                                ? `${(rowB.warehousePriceMin / 1000).toFixed(0)}–${(
                                    rowB.warehousePriceMax / 1000
                                  ).toFixed(0)}k`
                                : "--"}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100 space-y-1.5 text-xs">
                      <div className="flex justify-between items-center tabular-nums">
                        <span className="text-gray-500">
                          Giá Hòa Vốn quy đổi từ TQ:
                        </span>
                        <span className="font-bold text-dark">
                          {rowA?.fairValueWarehouseVnd.toLocaleString("vi-VN")} đ/kg
                        </span>
                      </div>
                      {fc5d && (
                        <div className="flex justify-between items-center tabular-nums">
                          <span className="text-gray-500">
                            Khung dự báo 5 ngày tới:
                          </span>
                          <span className="font-extrabold text-primary">
                            {(fc5d.lowVnd / 1000).toFixed(1).replace(/\.0$/, "")}k –{" "}
                            {(fc5d.highVnd / 1000).toFixed(1).replace(/\.0$/, "")}k (Cơ sở{" "}
                            {(fc5d.baseVnd / 1000).toFixed(1).replace(/\.0$/, "")}k)
                          </span>
                        </div>
                      )}
                      <div className="pt-1 text-right">
                        <span
                          className={`text-xs font-bold ${
                            isSelected ? "text-secondary" : "text-primary"
                          }`}
                        >
                          {isSelected
                            ? "● Đang xem chi tiết dự báo bên dưới"
                            : "Bấm để xem biểu đồ dự báo →"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>

          {/* KHỐI CHI TIẾT KHUNG DỰ BÁO 3 - 5 - 7 NGÀY CỦA KHU VỰC ĐANG CHỌN */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                  Phân tích khung giá dự báo ngắn hạn (Không khuyến nghị Mua/Bán)
                </div>
                <h3 className="text-2xl font-bold text-dark">
                  {REGION_META[selectedRegion].name} —{" "}
                  <span className="text-primary">
                    {VARIETY_META[selectedVariety].name}
                  </span>
                </h3>
              </div>

              {/* Bộ chọn Phẩm cấp (Loại A / Loại B / Loại C-Kem) */}
              <div className="flex gap-2 flex-wrap">
                {(["A", "B", "C_kem"] as GradeCode[]).map((g) => (
                  <button
                    key={g}
                    onClick={() => setSelectedGrade(g)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      selectedGrade === g
                        ? "bg-primary text-white shadow-sm"
                        : "bg-cream text-primary border border-primary/25 hover:bg-[#e5e8ce]"
                    }`}
                  >
                    {GRADE_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            {/* Biểu đồ SVG Fan Chart + Bảng 3 mốc 3-5-7 ngày */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8">
                <ForecastBandChart
                  currentDate={report.reportDate}
                  currentWarehouseAvgVnd={activePriceRow.warehousePriceAvg}
                  fairValueWarehouseVnd={activePriceRow.fairValueWarehouseVnd}
                  bands={activeForecastBands}
                  varietyLabel={VARIETY_META[selectedVariety].name}
                  regionLabel={REGION_META[selectedRegion].shortName}
                  gradeLabel={GRADE_LABELS[selectedGrade]}
                />
              </div>

              <div className="xl:col-span-4 space-y-3">
                <div className="bg-cream/65 rounded-2xl p-4 border border-primary/15">
                  <div className="text-xs font-bold uppercase text-primary mb-2">
                    Khung dự báo định lượng (VNĐ/kg tại kho)
                  </div>
                  <div className="space-y-2.5">
                    {activeForecastBands
                      .slice()
                      .sort((a, b) => a.horizonDays - b.horizonDays)
                      .map((b) => (
                        <div
                          key={b.horizonDays}
                          className="bg-white rounded-xl p-3 border border-gray-100 shadow-xs"
                        >
                          <div className="flex justify-between items-center text-xs font-semibold text-gray-500 mb-1">
                            <span>
                              +{b.horizonDays} Ngày ({formatDateVi(b.targetDate)})
                            </span>
                            <span className="text-primary font-bold">
                              Cơ sở: {b.baseVnd.toLocaleString("vi-VN")}đ
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-sm font-extrabold text-dark tabular-nums">
                            <span>Thận trọng: {b.lowVnd.toLocaleString("vi-VN")}đ</span>
                            <span className="text-gray-300">|</span>
                            <span>Tích cực: {b.highVnd.toLocaleString("vi-VN")}đ</span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 text-xs text-gray-600 leading-relaxed">
                  <strong className="text-dark">Lưu ý khách quan:</strong> Khung dự
                  báo phản ánh mặt bằng giá thu mua bình quân tại kho xuất khẩu.
                  Giá giao dịch thực tế của từng vườn phụ thuộc vào độ tuổi trái,
                  tỷ lệ hộc đều, cự ly vận chuyển và điều kiện thương lượng tại
                  địa phương.
                </div>
              </div>
            </div>

            {/* Giải trình 5 nhóm biến số cấu thành dự báo */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-bold text-dark text-base">
                  Cơ Sở Tính Toán 5 Nhóm Yếu Tố Tác Động Lên Khung Giá 5 Ngày Tới
                </h4>
                <Link
                  href="/phuong-phap"
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Xem chi tiết công thức toán học →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                {fiveDayDrivers.map((drv) => (
                  <div
                    key={drv.key}
                    className={`rounded-xl p-3.5 border ${
                      drv.available
                        ? "bg-white border-gray-200"
                        : "bg-gray-50 border-dashed border-gray-300 opacity-80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-gray-500 mb-1">
                      <span>Trọng số {Math.round(drv.normalizedWeight * 100)}%</span>
                      <span
                        className={`px-2 py-0.5 rounded-full tabular-nums ${
                          drv.contribution5dVnd > 0
                            ? "bg-[#eef5eb] text-primary"
                            : drv.contribution5dVnd < 0
                            ? "bg-[#fdf2f4] text-accent"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {drv.contribution5dVnd >= 0 ? "+" : ""}
                        {drv.contribution5dVnd.toLocaleString("vi-VN")}đ
                      </span>
                    </div>
                    <div className="font-bold text-dark text-xs mb-1">
                      {drv.label}
                    </div>
                    <p className="text-[11px] text-gray-500 leading-snug">
                      {drv.rawSignalNote}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bảng tổng hợp đầy đủ 3 Phẩm cấp (A, B, C/Kem) của vùng đang chọn */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-cream text-dark border-y border-primary/15 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-bold">Phẩm cấp</th>
                    <th className="py-3 px-4 font-bold text-right">Giá tại Kho (VNĐ/kg)</th>
                    <th className="py-3 px-4 font-bold text-right">Giá tại Vườn tham khảo</th>
                    <th className="py-3 px-4 font-bold text-right">Giá Hòa Vốn TQ</th>
                    <th className="py-3 px-4 font-bold text-right">Khung dự báo +5 Ngày</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {regionAllGrades.map((row) => {
                    const fc5 = forecasts.find(
                      (f) =>
                        f.region === row.region &&
                        f.variety === row.variety &&
                        f.grade === row.grade &&
                        f.horizonDays === 5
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
                          {GRADE_LABELS[row.grade]}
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
                        <td className="py-3.5 px-4 text-right text-dark font-semibold">
                          {row.fairValueWarehouseVnd.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-3.5 px-4 text-right text-primary font-bold">
                          {fc5
                            ? `${fc5.lowVnd.toLocaleString("vi-VN")} – ${fc5.highVnd.toLocaleString("vi-VN")}`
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

        {/* 3. CẦU NỐI GIÁ MINH BẠCH CHỢ TRUNG QUỐC -> KHO VIỆT NAM */}
        <NetbackWaterfallCard
          selectedRegion={selectedRegion}
          selectedVariety={selectedVariety}
          cnyVndRate={report.cnyVndRate}
          chinaPrices={chinaPrices}
          gradeAPriceRow={gradeARowForSelected}
        />

        {/* 4. THỜI TIẾT 18 HUYỆN TRỌNG ĐIỂM & SẢN LƯỢNG ĐỊA PHƯƠNG */}
        <DistrictWeatherGrid
          districts={districtsWeather}
          localSupplyOutlooks={localSupplyOutlooks}
        />

        {/* 5. DANH MỤC NGUỒN DẪN KIỂM CHỨNG */}
        <CitationsVault citations={citations} />
      </div>
    </main>
  );
}

