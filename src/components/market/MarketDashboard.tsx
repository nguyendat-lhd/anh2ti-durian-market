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
import type { EnrichedForecastBand } from "@/lib/queries";
import { ForecastBandChart } from "./ForecastBandChart";
import { DistrictWeatherGrid } from "./DistrictWeatherGrid";
import { CitationsVault } from "./CitationsVault";
import { PriceDeltaBadge } from "./PriceDeltaBadge";
import { DateSwitcherSelect } from "./DateSwitcherSelect";

interface DashboardProps {
  data: NonNullable<
    Awaited<
      ReturnType<typeof import("@/lib/queries").getMarketDashboardData>
    >
  >;
  isArchiveView?: boolean;
}

const GRADE_SHORT_LABELS: Record<GradeCode, string> = {
  A: "Loại A (Hàng đẹp)",
  B: "Loại B (Hàng nhì)",
  C_kem: "Hàng Xô / Kem",
};

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function formatPriceRange(min: number | null, max: number | null): string {
  if (!min || !max) return "--";
  return `${(min / 1000).toFixed(0)}.000 – ${(max / 1000).toFixed(0)}.000`;
}

export function MarketDashboard({
  data,
  isArchiveView = false,
}: DashboardProps) {
  const [detailRegionFilter, setDetailRegionFilter] = useState<
    "all" | RegionCode
  >("all");
  const [selectedRegion, setSelectedRegion] = useState<RegionCode>("mien_tay");
  const [selectedVariety, setSelectedVariety] =
    useState<VarietyCode>("monthong");
  const [selectedGrade, setSelectedGrade] = useState<GradeCode>("A");

  const {
    report,
    latestDate,
    availableDates,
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

  const jumpToDetail = (region: RegionCode) => {
    setDetailRegionFilter(region);
    const el = document.getElementById("chi-tiet-gia");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToForecast = (
    region: RegionCode,
    variety: VarietyCode,
    grade: GradeCode
  ) => {
    setSelectedRegion(region);
    setSelectedVariety(variety);
    setSelectedGrade(grade);
    const el = document.getElementById("du-bao");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const visibleDetailRegions: RegionCode[] =
    detailRegionFilter === "all"
      ? ["mien_tay", "mien_dong", "tay_nguyen"]
      : [detailRegionFilter];

  const currentAnchorPrice =
    activePriceRow.warehousePriceAvg ?? activePriceRow.fairValueWarehouseVnd;

  return (
    <main className="flex-1 bg-cream">
      {/* Thanh thông báo khi đang xem lại bản tin lưu trữ (/lich-su/YYYY-MM-DD) */}
      {isArchiveView && (
        <div className="bg-dark text-white border-b border-white/10 py-2.5 px-4 sm:px-6">
          <div className="container mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-0.5 rounded bg-secondary text-dark font-extrabold text-[11px] uppercase">
                Bản lưu trữ
              </span>
              <span>
                Bạn đang xem lại số liệu & khung dự báo công bố ngày{" "}
                <strong className="text-secondary">
                  {formatDateVi(report.reportDate)}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-4 font-bold shrink-0">
              <Link
                href="/lich-su"
                className="text-white/85 hover:text-secondary transition-colors"
              >
                ← Danh sách lịch sử
              </Link>
              {report.reportDate !== latestDate && (
                <Link
                  href="/"
                  className="text-secondary hover:underline transition-colors"
                >
                  Xem giá hôm nay ({formatDateVi(latestDate)}) →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          1. HERO SECTION — GỌN GÀNG, CHỈ HIỂN THỊ GIÁ CHÍNH NHƯ THƯƠNG LÁI BÁO
         ===================================================================== */}
      <section
        id="bang-gia"
        className="bg-primary text-white py-10 sm:py-14 px-4 sm:px-6 relative overflow-hidden scroll-mt-16"
      >
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full bg-secondary blur-3xl" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white blur-3xl" />
        </div>

        <div className="container mx-auto max-w-6xl relative z-10">
          {/* Đầu mục Hero + Bộ chọn ngày nhỏ gọn */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
            <div>
              <div className="mb-3">
                <DateSwitcherSelect
                  currentDate={report.reportDate}
                  latestDate={latestDate}
                  availableDates={availableDates}
                  isArchiveView={isArchiveView}
                />
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                {isArchiveView
                  ? `Giá Sầu Riêng Ngày ${formatDateVi(report.reportDate)}`
                  : "Giá Sầu Riêng Chính Hôm Nay"}
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-1.5 max-w-2xl">
                {report.marketHeadline}
              </p>
            </div>

            <div className="text-xs text-white/80 bg-dark/40 border border-white/15 rounded-xl px-4 py-2.5 shrink-0 self-start lg:self-auto">
              <div>
                Giá báo chuẩn <strong>Hàng Đẹp (Loại A)</strong> tại vựa/kho • Đvt: VNĐ/kg
              </div>
              <div className="text-white/65 mt-0.5">
                Xu hướng tăng <span className="text-emerald-300 font-bold">▲</span> / giảm{" "}
                <span className="text-red-300 font-bold">▼</span> so với phiên trước
              </div>
            </div>
          </div>

          {/* 3 THẺ GIÁ CHÍNH CỦA 3 VÙNG (SẦU THÁI & RI6) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {(["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]).map(
              (reg) => {
                const rMeta = REGION_META[reg];
                const thaiA = vnPrices.find(
                  (p) =>
                    p.region === reg &&
                    p.variety === "monthong" &&
                    p.grade === "A"
                );
                const ri6A = vnPrices.find(
                  (p) =>
                    p.region === reg && p.variety === "ri6" && p.grade === "A"
                );

                return (
                  <div
                    key={reg}
                    className="bg-white text-gray-800 rounded-2xl shadow-lg border border-white/40 p-5 sm:p-6 flex flex-col justify-between"
                  >
                    <div>
                      {/* Tên Vùng */}
                      <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-gray-100">
                        <div>
                          <h2 className="font-extrabold text-lg sm:text-xl text-dark">
                            {rMeta.shortName}
                          </h2>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {rMeta.provincesLabel}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                            thaiA?.isInSeason
                              ? "bg-[#eef5eb] text-primary"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {thaiA?.isInSeason ? "Đang thu mua" : "Trái vụ"}
                        </span>
                      </div>

                      {/* 2 dòng Giá Chính: Sầu Thái & Ri6 */}
                      <div className="space-y-4">
                        {/* Sầu Thái (Monthong) */}
                        <div
                          onClick={() => jumpToForecast(reg, "monthong", "A")}
                          className="group cursor-pointer rounded-xl p-3 -mx-1 hover:bg-cream/60 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-sm font-bold text-gray-700 group-hover:text-primary transition-colors">
                              Sầu Thái (Monthong)
                            </span>
                            {thaiA && (
                              <PriceDeltaBadge
                                currentAvg={thaiA.warehousePriceAvg}
                                changeVnd={thaiA.changeVsPrevVnd}
                              />
                            )}
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xl xl:text-2xl font-extrabold text-dark tabular-nums whitespace-nowrap">
                              {thaiA
                                ? formatPriceRange(
                                    thaiA.warehousePriceMin,
                                    thaiA.warehousePriceMax
                                  )
                                : "--"}
                            </span>
                            <span className="text-xs text-gray-400 font-medium whitespace-nowrap">
                              đ/kg
                            </span>
                          </div>
                        </div>

                        <div className="border-t border-dashed border-gray-200" />

                        {/* Sầu Ri6 */}
                        <div
                          onClick={() => jumpToForecast(reg, "ri6", "A")}
                          className="group cursor-pointer rounded-xl p-3 -mx-1 hover:bg-cream/60 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-sm font-bold text-gray-700 group-hover:text-primary transition-colors">
                              Sầu Ri6
                            </span>
                            {ri6A && (
                              <PriceDeltaBadge
                                currentAvg={ri6A.warehousePriceAvg}
                                changeVnd={ri6A.changeVsPrevVnd}
                              />
                            )}
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xl xl:text-2xl font-extrabold text-dark tabular-nums whitespace-nowrap">
                              {ri6A
                                ? formatPriceRange(
                                    ri6A.warehousePriceMin,
                                    ri6A.warehousePriceMax
                                  )
                                : "--"}
                            </span>
                            <span className="text-xs text-gray-400 font-medium whitespace-nowrap">
                              đ/kg
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Link xuống bảng chi tiết */}
                    <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => jumpToDetail(reg)}
                        className="font-bold text-primary hover:text-primary-hover hover:underline cursor-pointer text-left"
                      >
                        Chi tiết Loại B, Xô & Giá vườn ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToForecast(reg, "monthong", "A")}
                        className="font-semibold text-gray-500 hover:text-dark cursor-pointer shrink-0"
                      >
                        Dự báo →
                      </button>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          PHẦN THÂN TRANG TRÊN NỀN KEM DỊU MẮT (#F2F4DE)
         ===================================================================== */}
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12 space-y-12">
        {/* ===================================================================
            2. SECTION MẶT BẰNG GIÁ SỈ TẠI CHỢ ĐẦU MỐI TRUNG QUỐC (#gia-cho-trung-quoc)
           =================================================================== */}
        <section id="gia-cho-trung-quoc" className="scroll-mt-20 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
                Thị trường tiêu thụ đầu ra
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-dark">
                Mặt Bằng Giá Sỉ Tại Chợ Đầu Mối Trung Quốc Trong Ngày
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Ghi nhận giá mở bán sỉ chuẩn Loại A tại chợ Giang Nam (Quảng
                Châu) và chợ Gia Hưng (Chiết Giang), quy đổi theo kg trái tịnh.
              </p>
            </div>

            <div className="bg-white rounded-xl px-4 py-2.5 border border-gray-200/80 shadow-2xs text-xs text-gray-600 shrink-0 self-start md:self-auto">
              <div>
                Tỷ giá tham chiếu:{" "}
                <strong className="text-dark tabular-nums">
                  1 CNY = {report.cnyVndRate.toLocaleString("vi-VN")} VNĐ
                </strong>
              </div>
              <div className="text-gray-500 mt-0.5">
                Cửa khẩu: <strong className="text-primary">{report.borderStatusLabel}</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
            {chinaPrices.map((cp) => {
              const vndMin = Math.round(cp.priceCnyPerKgMin * report.cnyVndRate);
              const vndMax = Math.round(cp.priceCnyPerKgMax * report.cnyVndRate);
              const prevCny = cp.priceCnyPerKgAvg - cp.change3dCnyPerKg;
              const pct3d =
                prevCny > 0
                  ? Math.abs((cp.change3dCnyPerKg / prevCny) * 100)
                      .toFixed(1)
                      .replace(".", ",")
                  : "0,0";

              return (
                <div
                  key={cp.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-xs font-extrabold ${
                          cp.originCountry === "VN"
                            ? "text-primary"
                            : "text-amber-800"
                        }`}
                      >
                        {cp.originCountry === "VN"
                          ? cp.variety === "monthong"
                            ? "Sầu Thái VN"
                            : "Sầu Ri6 VN"
                          : "Sầu Thái (Thái Lan)"}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums whitespace-nowrap ${
                          cp.change3dCnyPerKg > 0
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : cp.change3dCnyPerKg < 0
                            ? "bg-red-50 text-red-600 border-red-200"
                            : "bg-gray-100 text-gray-500 border-gray-200"
                        }`}
                      >
                        {cp.change3dCnyPerKg > 0
                          ? `▲ +${pct3d}%`
                          : cp.change3dCnyPerKg < 0
                          ? `▼ -${pct3d}%`
                          : "0,0%"}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-gray-500 mt-1">
                      {cp.marketCode === "jiangnan_gz"
                        ? "Chợ Giang Nam (Quảng Châu)"
                        : "Chợ Gia Hưng (Chiết Giang)"}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 tabular-nums">
                    <div className="text-lg font-extrabold text-dark">
                      {cp.priceCnyPerKgMin} – {cp.priceCnyPerKgMax}{" "}
                      <span className="text-xs font-bold text-gray-500">
                        NDT/kg
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      ~{(vndMin / 1000).toFixed(0)}.000 –{" "}
                      {(vndMax / 1000).toFixed(0)}.000 đ/kg
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===================================================================
            3. SECTION BẢNG GIÁ CHI TIẾT CÁC LOẠI TRONG NGÀY (#chi-tiet-gia)
           =================================================================== */}
        <section id="chi-tiet-gia" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
                Chi tiết phân loại trong ngày
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-dark">
                Bảng Giá Chi Tiết Theo Vùng & Phẩm Cấp
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Đầy đủ mức giá thu mua tại Kho đóng gói và giá tham khảo cắt tại
                Vườn cho Loại A, Loại B và Hàng Xô / Kem.
              </p>
            </div>

            {/* Bộ lọc vùng */}
            <div className="flex gap-2 flex-wrap">
              {(
                [
                  { id: "all", label: "Tất cả 3 vùng" },
                  { id: "mien_tay", label: "Miền Tây" },
                  { id: "mien_dong", label: "Miền Đông" },
                  { id: "tay_nguyen", label: "Tây Nguyên" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailRegionFilter(tab.id)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    detailRegionFilter === tab.id
                      ? "bg-primary text-white shadow-xs"
                      : "bg-white text-primary border border-primary/30 hover:bg-white/80"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Các bảng giá chi tiết theo từng khu vực (rõ ràng, không bị dồn cột) */}
          <div className="space-y-5">
            {visibleDetailRegions.map((reg) => {
              const rMeta = REGION_META[reg];
              const regionRows = vnPrices.filter((p) => p.region === reg);
              const seasonNote =
                regionRows.find((r) => r.grade === "A")?.seasonNote ?? "";

              return (
                <div
                  key={reg}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
                >
                  <div className="px-5 sm:px-6 py-4 bg-cream/60 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="font-extrabold text-lg text-dark">
                        {rMeta.name}
                      </h3>
                      <span className="text-xs text-gray-500">
                        ({rMeta.provincesLabel})
                      </span>
                    </div>
                    {seasonNote && (
                      <span className="text-xs font-medium text-gray-600">
                        {seasonNote}
                      </span>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 bg-gray-50/60">
                          <th className="py-3 px-5 font-bold">Giống</th>
                          <th className="py-3 px-4 font-bold">Phân loại</th>
                          <th className="py-3 px-4 font-bold text-right whitespace-nowrap">
                            Giá tại Kho (đ/kg)
                          </th>
                          <th className="py-3 px-4 font-bold text-right whitespace-nowrap">
                            Giá tại Vườn (đ/kg)
                          </th>
                          <th className="py-3 px-4 font-bold text-right whitespace-nowrap">
                            So với hôm qua
                          </th>
                          <th className="py-3 px-5 font-bold text-right whitespace-nowrap">
                            Xu hướng 3–7N
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 tabular-nums">
                        {(["monthong", "ri6"] as VarietyCode[]).flatMap(
                          (variety) =>
                            (["A", "B", "C_kem"] as GradeCode[]).map(
                              (grade, gIdx) => {
                                const row = regionRows.find(
                                  (r) =>
                                    r.variety === variety && r.grade === grade
                                );
                                if (!row) return null;
                                return (
                                  <tr
                                    key={`${variety}-${grade}`}
                                    className={`hover:bg-cream/35 transition-colors ${
                                      variety === "ri6" && gIdx === 0
                                        ? "border-t-2 border-t-gray-200"
                                        : ""
                                    }`}
                                  >
                                    <td className="py-3.5 px-5 font-bold text-dark whitespace-nowrap">
                                      {gIdx === 0
                                        ? variety === "monthong"
                                          ? "Sầu Thái (Monthong)"
                                          : "Sầu Ri6"
                                        : ""}
                                    </td>
                                    <td className="py-3.5 px-4 text-gray-700 font-medium whitespace-nowrap">
                                      {GRADE_SHORT_LABELS[grade]}
                                    </td>
                                    <td
                                      className={`py-3.5 px-4 text-right whitespace-nowrap ${
                                        grade === "A"
                                          ? "font-extrabold text-primary text-base"
                                          : "font-bold text-dark"
                                      }`}
                                    >
                                      {formatPriceRange(
                                        row.warehousePriceMin,
                                        row.warehousePriceMax
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 text-right text-gray-600 whitespace-nowrap">
                                      {formatPriceRange(
                                        row.farmgatePriceMin,
                                        row.farmgatePriceMax
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                      <PriceDeltaBadge
                                        currentAvg={row.warehousePriceAvg}
                                        changeVnd={row.changeVsPrevVnd}
                                        showVndDiff
                                      />
                                    </td>
                                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          jumpToForecast(reg, variety, grade)
                                        }
                                        className="text-xs font-bold text-primary hover:underline cursor-pointer"
                                      >
                                        Xem dự báo →
                                      </button>
                                    </td>
                                  </tr>
                                );
                              }
                            )
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===================================================================
            4. SECTION KHUNG GIÁ DỰ BÁO 3 – 5 – 7 NGÀY TỚI (#du-bao)
           =================================================================== */}
        <section id="du-bao" className="scroll-mt-20 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                  <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-cream px-3 py-1 rounded-full border border-primary/20">
                    Xu hướng những ngày tới
                  </span>
                  <Link
                    href="/lich-su#doi-chieu-du-bao"
                    className="text-xs font-bold text-primary hover:text-primary-hover hover:underline"
                  >
                    Đối chiếu các kỳ dự báo trước →
                  </Link>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-dark">
                  Khung Giá Dự Báo 3 – 5 – 7 Ngày Tới
                </h2>
              </div>

              {/* Mốc hiện tại + % tăng giảm hôm nay đặt ngay cạnh tiêu đề để dễ định hình trước khi xem biểu đồ */}
              <div className="bg-cream/65 rounded-xl px-4 py-3 border border-primary/15 flex items-center gap-4 self-start lg:self-auto">
                <div>
                  <div className="text-[11px] font-semibold text-gray-500 uppercase">
                    Mốc giá TB hôm nay
                  </div>
                  <div className="text-xl font-extrabold text-dark tabular-nums">
                    {currentAnchorPrice.toLocaleString("vi-VN")} đ/kg
                  </div>
                </div>
                <PriceDeltaBadge
                  currentAvg={activePriceRow.warehousePriceAvg}
                  changeVnd={activePriceRow.changeVsPrevVnd}
                  showVndDiff
                  size="md"
                />
              </div>
            </div>

            {/* Bộ chọn Khu vực / Giống / Phẩm cấp cân đối */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200/70">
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
                      className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                        selectedRegion === r
                          ? "bg-primary text-white"
                          : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-100"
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
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                      selectedVariety === v
                        ? "bg-secondary text-dark"
                        : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {v === "monthong" ? "Sầu Thái (Monthong)" : "Sầu Ri6"}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                  Phân loại:
                </span>
                {(["A", "B", "C_kem"] as GradeCode[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGrade(g)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      selectedGrade === g
                        ? "bg-dark text-white"
                        : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {GRADE_SHORT_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            {/* Biểu đồ (8 cột) + 3 Thẻ mốc ngày (4 cột) chiều cao cân xứng */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 flex">
                <div className="w-full">
                  <ForecastBandChart
                    currentDate={report.reportDate}
                    currentPriceVnd={currentAnchorPrice}
                    bands={activeForecastBands}
                    varietyLabel={VARIETY_META[selectedVariety].name}
                    regionLabel={REGION_META[selectedRegion].shortName}
                    gradeLabel={GRADE_SHORT_LABELS[selectedGrade]}
                  />
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col justify-between gap-3">
                {activeForecastBands
                  .slice()
                  .sort((a, b) => a.horizonDays - b.horizonDays)
                  .map((b) => {
                    const diffFromNow = b.baseVnd - currentAnchorPrice;
                    return (
                      <div
                        key={b.horizonDays}
                        className="flex-1 bg-cream/55 rounded-2xl p-4 border border-primary/15 flex flex-col justify-center"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
                            Dự báo +{b.horizonDays} Ngày ({formatDateVi(b.targetDate)})
                          </span>
                          <PriceDeltaBadge
                            currentAvg={b.baseVnd}
                            changeVnd={diffFromNow}
                          />
                        </div>
                        <div className="text-xl font-extrabold text-primary tabular-nums">
                          {b.lowVnd.toLocaleString("vi-VN")} –{" "}
                          {b.highVnd.toLocaleString("vi-VN")} đ
                        </div>
                        <div className="text-xs text-gray-600 mt-1 tabular-nums">
                          Mức trung tâm dự kiến:{" "}
                          <strong className="text-dark">
                            {b.baseVnd.toLocaleString("vi-VN")} đ/kg
                          </strong>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* 3 Thẻ Điểm tin Bối cảnh Thị trường nằm ngang cân đối bên dưới */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                  Sức tiêu thụ chợ Trung Quốc
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {report.chinaArrivalSummary}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                  Thông quan cửa khẩu
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {report.borderSummary}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                  Nguồn cung Thái Lan
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {report.thaiCompetitionSummary}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            4. THỜI TIẾT 18 HUYỆN TRỌNG ĐIỂM & SẢN LƯỢNG ĐỊA PHƯƠNG
           =================================================================== */}
        <DistrictWeatherGrid
          districts={districtsWeather}
          localSupplyOutlooks={localSupplyOutlooks}
        />

        {/* ===================================================================
            5. NGUỒN THÔNG TIN CÔNG KHAI CÓ THỂ XÁC THỰC
           =================================================================== */}
        <CitationsVault citations={citations} />
      </div>
    </main>
  );
}
