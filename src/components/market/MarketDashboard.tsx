"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  REGION_META,
  VARIETY_META,
  type GradeCode,
  type RegionCode,
  type VarietyCode,
} from "@/db/constants";
import type { EnrichedForecastBand, EnrichedRegionalPrice } from "@/lib/queries";
import { partitionRegionsByAvailability } from "@/lib/region-availability";
import { computeOrchardReferenceBand } from "@/lib/engine/orchard-reference";
import { ForecastBandChart } from "./ForecastBandChart";
import { DistrictWeatherGrid } from "./DistrictWeatherGrid";
import { CitationsVault } from "./CitationsVault";
import { PriceDeltaBadge } from "./PriceDeltaBadge";
import { DateSwitcherSelect } from "./DateSwitcherSelect";
import { OrchardPriceEstimator } from "./OrchardPriceEstimator";
import { CommunityEngagementSection } from "./CommunityEngagementSection";

interface DashboardProps {
  data: NonNullable<
    Awaited<ReturnType<typeof import("@/lib/queries").getMarketDashboardData>>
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

function getOrchard73PreviewShort(
  vnPrices: EnrichedRegionalPrice[],
  region: RegionCode,
  variety: VarietyCode
): string | null {
  const rowA = vnPrices.find(
    (p) => p.region === region && p.variety === variety && p.grade === "A"
  );
  if (!rowA || rowA.warehousePriceAvg === null) return null;
  const rowB = vnPrices.find(
    (p) => p.region === region && p.variety === variety && p.grade === "B"
  );
  const rowC = vnPrices.find(
    (p) => p.region === region && p.variety === variety && p.grade === "C_kem"
  );

  const band = computeOrchardReferenceBand(
    {
      gradeAMin:
        rowA.farmgatePriceMin ??
        Math.max(15000, (rowA.warehousePriceMin ?? 70000) - 4000),
      gradeAMax:
        rowA.farmgatePriceMax ??
        Math.max(20000, (rowA.warehousePriceMax ?? 76000) - 4000),
      gradeBMin:
        rowB?.farmgatePriceMin ??
        Math.round((rowA.farmgatePriceMin ?? 65000) * 0.78),
      gradeBMax:
        rowB?.farmgatePriceMax ??
        Math.round((rowA.farmgatePriceMax ?? 72000) * 0.8),
      gradeCMin:
        rowC?.farmgatePriceMin ??
        Math.round((rowA.farmgatePriceMin ?? 65000) * 0.48),
      gradeCMax:
        rowC?.farmgatePriceMax ??
        Math.round((rowA.farmgatePriceMax ?? 72000) * 0.52),
      gradeAChangeVnd: rowA.changeVsPrevVnd,
      gradeBChangeVnd:
        rowB?.changeVsPrevVnd ?? Math.round(rowA.changeVsPrevVnd * 0.7),
      gradeCChangeVnd: rowC?.changeVsPrevVnd ?? 0,
    },
    { pctA: 70, pctB: 20, pctC: 10 }
  );

  return `${Math.round(band.lowVndPerKg / 1000)}–${Math.round(
    band.highVndPerKg / 1000
  )}k`;
}

export function MarketDashboard({
  data,
  isArchiveView = false,
}: DashboardProps) {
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

  const { activeRegions, inactiveRegions } =
    partitionRegionsByAvailability(vnPrices);

  const defaultRegion: RegionCode = activeRegions[0] ?? "mien_tay";

  const [detailRegionFilter, setDetailRegionFilter] = useState<
    "all" | RegionCode
  >("all");
  const [orchardRegion, setOrchardRegion] =
    useState<RegionCode>(defaultRegion);
  const [selectedRegion, setSelectedRegion] =
    useState<RegionCode>(defaultRegion);
  const [selectedVariety, setSelectedVariety] =
    useState<VarietyCode>("monthong");
  const [selectedGrade, setSelectedGrade] = useState<GradeCode>("A");
  const [showMobileOrchardCue, setShowMobileOrchardCue] = useState(true);

  useEffect(() => {
    const checkOrchardVisibility = () => {
      const el = document.getElementById("gia-vuon-tham-khao");
      if (!el) {
        setShowMobileOrchardCue(false);
        return;
      }
      const rect = el.getBoundingClientRect();
      // Chỉ hiện thanh nhắc nhỏ trên điện thoại khi mục Giá nhà vườn vẫn còn nằm khuất phía dưới màn hình
      setShowMobileOrchardCue(rect.top > window.innerHeight * 0.82);
    };

    checkOrchardVisibility();
    window.addEventListener("scroll", checkOrchardVisibility, {
      passive: true,
    });
    window.addEventListener("resize", checkOrchardVisibility);
    return () => {
      window.removeEventListener("scroll", checkOrchardVisibility);
      window.removeEventListener("resize", checkOrchardVisibility);
    };
  }, []);

  // Đảm bảo luôn trỏ vào vùng có dữ liệu thực tế (kể cả khi chuyển qua lại giữa các ngày lưu trữ)
  const effectiveRegion: RegionCode = activeRegions.includes(selectedRegion)
    ? selectedRegion
    : defaultRegion;

  const activePriceRow =
    vnPrices.find(
      (p) =>
        p.region === effectiveRegion &&
        p.variety === selectedVariety &&
        p.grade === selectedGrade
    ) ??
    vnPrices.find((p) => p.region === effectiveRegion) ??
    vnPrices[0];

  const activeForecastBands: EnrichedForecastBand[] = forecasts.filter(
    (f) =>
      f.region === effectiveRegion &&
      f.variety === selectedVariety &&
      f.grade === selectedGrade
  );

  const jumpToDetail = (region: RegionCode) => {
    setDetailRegionFilter(activeRegions.length > 1 ? region : "all");
    const el = document.getElementById("chi-tiet-gia");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToOrchard = (region?: RegionCode) => {
    if (region) {
      setOrchardRegion(region);
    }
    const el = document.getElementById("gia-vuon-tham-khao");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToFeedback = () => {
    const el = document.getElementById("gop-y");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToSubscribe = () => {
    const el = document.getElementById("nhan-tin");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      const input = document.getElementById(
        "alert-contact-input"
      ) as HTMLInputElement | null;
      if (input) {
        input.focus({ preventScroll: true });
      }
    }, 550);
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
    detailRegionFilter === "all" || !activeRegions.includes(detailRegionFilter)
      ? activeRegions
      : [detailRegionFilter];

  const currentAnchorPrice =
    activePriceRow.warehousePriceAvg ?? activePriceRow.fairValueWarehouseVnd;

  return (
    <main className="flex-1">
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
          1. HERO SECTION — TỰ ĐỘNG THÍCH ỨNG THEO 1 VÙNG / 2 VÙNG / 3 VÙNG CÓ HÀNG
         ===================================================================== */}
      <section
        id="bang-gia"
        className="bg-primary text-white py-10 sm:py-12 px-4 sm:px-6 relative overflow-hidden scroll-mt-44 lg:scroll-mt-16"
      >
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full bg-secondary blur-3xl" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white blur-3xl" />
        </div>

        <div className="container mx-auto max-w-6xl relative z-10">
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
                Giá báo chuẩn <strong>Hàng Đẹp (Loại A)</strong> tại vựa/kho •
                Đvt: VNĐ/kg
              </div>
              <div className="text-white/65 mt-0.5">
                Xu hướng tăng{" "}
                <span className="text-emerald-300 font-bold">▲</span> / giảm{" "}
                <span className="text-red-300 font-bold">▼</span> so với phiên
                trước
              </div>
            </div>
          </div>

          {/* TRƯỜNG HỢP CHỈ CÓ 1 VÙNG CUNG CẤP: Thẻ Spotlight Trải Ngang 2 Cột (Sầu Thái | Sầu Ri6) */}
          {activeRegions.length === 1 ? (
            (() => {
              const reg = activeRegions[0];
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
                <div className="bg-white text-gray-800 rounded-2xl shadow-lg border border-white/40 p-6 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-gray-100">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-extrabold text-xl sm:text-2xl text-dark">
                          {rMeta.name}
                        </h2>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#eef5eb] text-primary">
                          Vùng đang thu mua chính
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                        {rMeta.provincesLabel}
                        {thaiA?.seasonNote ? ` • ${thaiA.seasonNote}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => jumpToOrchard(reg)}
                        className="font-bold text-dark bg-cream hover:bg-secondary/35 border border-primary/25 px-3 py-1.5 rounded-full transition cursor-pointer"
                      >
                        🌾 Tính giá tại vườn (8/2, 7/3) ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToDetail(reg)}
                        className="font-bold text-primary hover:underline cursor-pointer"
                      >
                        Chi tiết Loại B, Xô ↓
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:divide-x md:divide-gray-100">
                    {/* Cột Sầu Thái */}
                    <div
                      onClick={() => jumpToForecast(reg, "monthong", "A")}
                      className="group cursor-pointer rounded-xl p-3 -m-2 hover:bg-cream/55 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-base font-bold text-gray-700 group-hover:text-primary transition-colors">
                          Sầu Thái (Monthong) — Loại A
                        </span>
                        {thaiA && (
                          <PriceDeltaBadge
                            currentAvg={thaiA.warehousePriceAvg}
                            changeVnd={thaiA.changeVsPrevVnd}
                            size="md"
                          />
                        )}
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-dark tabular-nums">
                          {thaiA
                            ? formatPriceRange(
                                thaiA.warehousePriceMin,
                                thaiA.warehousePriceMax
                              )
                            : "--"}
                        </span>
                        <span className="text-xs sm:text-sm text-gray-500 font-medium">
                          đ/kg tại kho
                        </span>
                      </div>
                      {thaiA?.farmgatePriceMin && thaiA?.farmgatePriceMax && (
                        <div className="text-xs text-gray-500 mt-1.5 tabular-nums">
                          Tham khảo tại vườn:{" "}
                          <strong className="text-gray-700">
                            {formatPriceRange(
                              thaiA.farmgatePriceMin,
                              thaiA.farmgatePriceMax
                            )}{" "}
                            đ/kg
                          </strong>
                        </div>
                      )}
                    </div>

                    {/* Cột Sầu Ri6 */}
                    <div
                      onClick={() => jumpToForecast(reg, "ri6", "A")}
                      className="group cursor-pointer rounded-xl p-3 -m-2 md:ml-4 hover:bg-cream/55 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-base font-bold text-gray-700 group-hover:text-primary transition-colors">
                          Sầu Ri6 — Loại A
                        </span>
                        {ri6A && (
                          <PriceDeltaBadge
                            currentAvg={ri6A.warehousePriceAvg}
                            changeVnd={ri6A.changeVsPrevVnd}
                            size="md"
                          />
                        )}
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold text-dark tabular-nums">
                          {ri6A
                            ? formatPriceRange(
                                ri6A.warehousePriceMin,
                                ri6A.warehousePriceMax
                              )
                            : "--"}
                        </span>
                        <span className="text-xs sm:text-sm text-gray-500 font-medium">
                          đ/kg tại kho
                        </span>
                      </div>
                      {ri6A?.farmgatePriceMin && ri6A?.farmgatePriceMax && (
                        <div className="text-xs text-gray-500 mt-1.5 tabular-nums">
                          Tham khảo tại vườn:{" "}
                          <strong className="text-gray-700">
                            {formatPriceRange(
                              ri6A.farmgatePriceMin,
                              ri6A.farmgatePriceMax
                            )}{" "}
                            đ/kg
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            /* TRƯỜNG HỢP 2 VÙNG HOẶC 3 VÙNG CUNG CẤP: Chia đều 2 cột (md:grid-cols-2) hoặc 3 cột (lg:grid-cols-3) */
            <div
              className={`grid grid-cols-1 gap-5 ${
                activeRegions.length === 2
                  ? "md:grid-cols-2 gap-6"
                  : "lg:grid-cols-3"
              }`}
            >
              {activeRegions.map((reg) => {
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
                      <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-gray-100">
                        <div>
                          <h2 className="font-extrabold text-lg sm:text-xl text-dark">
                            {rMeta.shortName}
                          </h2>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {rMeta.provincesLabel}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap bg-[#eef5eb] text-primary">
                          Đang thu mua
                        </span>
                      </div>

                      <div className="space-y-4">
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

                    <div className="mt-4 pt-3 border-t border-gray-100 space-y-2.5">
                      {/* Thẻ tóm tắt nhỏ giúp trên điện thoại thấy ngay khung giá ước tính nhà vườn bên dưới */}
                      <button
                        type="button"
                        onClick={() => jumpToOrchard(reg)}
                        className="w-full rounded-xl bg-cream/75 hover:bg-cream border border-primary/20 px-3 py-2 text-left transition cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-primary">
                            🌾 Ước tính giá vườn (7/3):
                          </span>
                          <span className="font-bold text-dark tabular-nums">
                            {[
                              getOrchard73PreviewShort(
                                vnPrices,
                                reg,
                                "monthong"
                              )
                                ? `Thái ${getOrchard73PreviewShort(
                                    vnPrices,
                                    reg,
                                    "monthong"
                                  )}`
                                : null,
                              getOrchard73PreviewShort(vnPrices, reg, "ri6")
                                ? `Ri6 ${getOrchard73PreviewShort(
                                    vnPrices,
                                    reg,
                                    "ri6"
                                  )}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-gray-600 group-hover:text-primary mt-0.5 flex items-center justify-between">
                          <span>Chỉnh theo tỉ lệ 8/2, 7/3, 6/4 ở mục dưới</span>
                          <span className="font-bold text-primary">Tính ngay ↓</span>
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-2 text-xs px-0.5">
                        <button
                          type="button"
                          onClick={() => jumpToDetail(reg)}
                          className="font-bold text-primary hover:text-primary-hover hover:underline cursor-pointer text-left"
                        >
                          Bảng giá Loại B & Hàng Xô ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToForecast(reg, "monthong", "A")}
                          className="font-semibold text-gray-500 hover:text-dark cursor-pointer shrink-0"
                        >
                          Dự báo 3–7N →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* DÒNG GHI CHÚ NHỎ GỌN CHO VÙNG KHÔNG CÓ HÀNG / CHƯA THU THẬP ĐƯỢC DỮ LIỆU */}
          {inactiveRegions.length > 0 && (
            <div className="mt-4 rounded-xl bg-dark/35 border border-white/15 px-4 py-2.5 text-xs text-white/85 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-secondary whitespace-nowrap">
                Ghi chú vùng trồng:
              </span>
              <span>
                Khu vực{" "}
                <strong className="text-white">
                  {inactiveRegions
                    .map((ir) => REGION_META[ir.region].shortName)
                    .join(", ")}
                </strong>{" "}
                tạm ẩn bảng giá —{" "}
                {inactiveRegions
                  .map(
                    (ir) =>
                      `${
                        inactiveRegions.length > 1
                          ? `${REGION_META[ir.region].shortName}: `
                          : ""
                      }${ir.reason.charAt(0).toLowerCase()}${ir.reason.slice(1)}`
                  )
                  .join("; ")}
                .
              </span>
            </div>
          )}

          {/* DẢI CTA GỌN NGAY SAU KHI XEM GIÁ CHÍNH TRÊN HERO */}
          <div className="mt-4 rounded-2xl bg-white/10 border border-white/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-white/90">
              <strong className="text-secondary">
                Bạn vừa xem giá hôm nay?
              </strong>{" "}
              Giúp chấm nhanh độ sát giá khu vực bạn hoặc đăng ký nhận bản tin
              6h30 sáng mai.
            </div>
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={jumpToFeedback}
                className="min-h-9 px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs whitespace-nowrap transition cursor-pointer"
              >
                Đánh giá 1 chạm ↓
              </button>
              <button
                type="button"
                onClick={jumpToSubscribe}
                className="min-h-9 px-3.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary-hover text-dark font-extrabold text-xs whitespace-nowrap transition shadow-2xs cursor-pointer"
              >
                Nhận tin Zalo / Email ↓
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          DẢI THÔNG TIN GỌN NHẸ NGAY DƯỚI HERO: GIÁ SỈ CHỢ ĐẦU MỐI TRUNG QUỐC
         ===================================================================== */}
      <div className="bg-white border-b border-gray-200/90 py-4 px-4 sm:px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-dark text-xs sm:text-sm">
              <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
              <span>Giá sỉ tại chợ đầu mối Trung Quốc trong ngày</span>
            </div>
            <div className="text-gray-500 tabular-nums">
              Quy đổi kg tịnh • Tỷ giá:{" "}
              <strong className="text-dark">
                1 CNY = {report.cnyVndRate.toLocaleString("vi-VN")} đ
              </strong>{" "}
              • Cửa khẩu:{" "}
              <strong className="text-primary">
                {report.borderStatusLabel}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-gray-200/80 rounded-xl bg-gray-50/85 border border-gray-200/80 overflow-hidden">
            {chinaPrices.map((cp) => {
              const vndMinK = Math.round(
                (cp.priceCnyPerKgMin * report.cnyVndRate) / 1000
              );
              const vndMaxK = Math.round(
                (cp.priceCnyPerKgMax * report.cnyVndRate) / 1000
              );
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
                  className="px-3.5 py-2.5 flex flex-col justify-between gap-1"
                >
                  <div className="text-xs font-extrabold text-dark truncate">
                    {cp.marketCode === "jiangnan_gz"
                      ? "Giang Nam (Quảng Châu)"
                      : "Gia Hưng (Chiết Giang)"}
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        cp.originCountry === "VN"
                          ? "text-primary"
                          : "text-amber-800"
                      }`}
                    >
                      {cp.originCountry === "VN"
                        ? cp.variety === "monthong"
                          ? "Sầu Thái VN"
                          : "Sầu Ri6 VN"
                        : "Sầu Thái (Thái)"}
                    </span>
                    <span
                      className={`text-[11px] font-bold tabular-nums whitespace-nowrap ${
                        cp.change3dCnyPerKg > 0
                          ? "text-emerald-700"
                          : cp.change3dCnyPerKg < 0
                          ? "text-red-600"
                          : "text-gray-500"
                      }`}
                    >
                      {cp.change3dCnyPerKg > 0
                        ? `▲ +${pct3d}%`
                        : cp.change3dCnyPerKg < 0
                        ? `▼ -${pct3d}%`
                        : "0,0%"}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-1 pt-0.5 tabular-nums">
                    <span className="text-sm font-extrabold text-dark whitespace-nowrap">
                      {cp.priceCnyPerKgMin}–{cp.priceCnyPerKgMax}{" "}
                      <span className="text-[11px] font-semibold text-gray-500">
                        NDT
                      </span>
                    </span>
                    <span className="text-[11px] text-gray-500 whitespace-nowrap">
                      ~{vndMinK}–{vndMaxK}k
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. SECTION BẢNG GIÁ CHI TIẾT — CHỈ HIỂN THỊ CÁC VÙNG ĐANG CÓ DỮ LIỆU
         ===================================================================== */}
      <section
        id="chi-tiet-gia"
        className="bg-cream py-12 sm:py-14 px-4 sm:px-6 scroll-mt-44 lg:scroll-mt-16"
      >
        <div className="container mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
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

            {/* Chỉ hiện bộ lọc vùng khi có từ 2 vùng có dữ liệu trở lên */}
            {activeRegions.length > 1 && (
              <div className="flex gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailRegionFilter("all")}
                  className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    detailRegionFilter === "all" ||
                    !activeRegions.includes(detailRegionFilter)
                      ? "bg-primary text-white shadow-xs"
                      : "bg-white text-primary border border-primary/30 hover:bg-white/80"
                  }`}
                >
                  {activeRegions.length === 2
                    ? "Cả 2 vùng đang thu mua"
                    : "Tất cả 3 vùng"}
                </button>
                {activeRegions.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setDetailRegionFilter(reg)}
                    className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                      detailRegionFilter === reg
                        ? "bg-primary text-white shadow-xs"
                        : "bg-white text-primary border border-primary/30 hover:bg-white/80"
                    }`}
                  >
                    {REGION_META[reg].shortName}
                  </button>
                ))}
              </div>
            )}
          </div>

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
                  <div className="px-5 sm:px-6 py-4 bg-gray-50/80 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
                        <tr className="border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 bg-white">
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
                                if (!row || row.warehousePriceAvg === null)
                                  return null;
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
        </div>
      </section>

      {/* =====================================================================
          3. TIỆN ÍCH KHUNG GIÁ THAM KHẢO TẠI VƯỜN THEO TỈ LỆ TRÁI — NỀN TRẮNG (#FFFFFF)
         ===================================================================== */}
      <OrchardPriceEstimator
        activeRegions={activeRegions}
        vnPrices={vnPrices}
        externalRegion={orchardRegion}
      />

      {/* CTA RÕ RÀNG NGAY SAU KHI NGƯỜI XEM ĐÃ TRA XONG TOÀN BỘ GIÁ VỰA & GIÁ VƯỜN */}
      <div className="bg-white pb-10 sm:pb-12 px-4 sm:px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="rounded-2xl bg-gradient-to-r from-[#2b4a21] to-[#213a19] text-white p-5 sm:p-6 shadow-sm border border-primary/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-secondary">
                Góp ý thực địa & Điểm tin 6h30 sáng
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Giá chỗ bạn hôm nay sát hay lệch? Nhận bảng giá sáng mai miễn phí
              </h3>
              <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
                1 chạm để giúp Anh 2 Tí hiệu chỉnh giá các vùng chuẩn hơn, hoặc
                để lại Zalo / Email nhận bản tóm tắt giá mới mỗi sáng.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={jumpToFeedback}
                className="min-h-11 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold text-xs sm:text-sm whitespace-nowrap transition cursor-pointer"
              >
                Chấm độ sát giá (1 chạm) ↓
              </button>
              <button
                type="button"
                onClick={jumpToSubscribe}
                className="min-h-11 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-hover text-dark font-extrabold text-xs sm:text-sm whitespace-nowrap transition shadow-xs cursor-pointer"
              >
                Đăng ký nhận qua Zalo / Email ↓
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. SECTION KHUNG GIÁ DỰ BÁO 3 – 5 – 7 NGÀY — NỀN XANH KEM DỊU (#EEF2E2)
         ===================================================================== */}
      <section
        id="du-bao"
        className="bg-[#eef2e2] py-12 sm:py-14 px-4 sm:px-6 scroll-mt-44 lg:scroll-mt-16"
      >
        <div className="container mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20">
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

            <div className="bg-white rounded-xl px-4 py-3 border border-primary/15 shadow-2xs flex items-center gap-4 self-start lg:self-auto shrink-0">
              <div>
                <div className="text-[11px] font-semibold text-gray-500 uppercase">
                  Mốc giá TB hôm nay ({REGION_META[effectiveRegion].shortName})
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

          <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200/80 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                Khu vực:
              </span>
              {activeRegions.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRegion(r)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    effectiveRegion === r
                      ? "bg-primary text-white"
                      : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-100"
                  }`}
                >
                  {REGION_META[r].shortName}
                </button>
              ))}
              {inactiveRegions.length > 0 && (
                <span className="text-xs text-gray-400 italic ml-1">
                  (Tạm ẩn:{" "}
                  {inactiveRegions
                    .map((ir) => REGION_META[ir.region].shortName)
                    .join(", ")}{" "}
                  — chưa có dữ liệu thu mua)
                </span>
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 flex">
              <div className="w-full">
                <ForecastBandChart
                  currentDate={report.reportDate}
                  currentPriceVnd={currentAnchorPrice}
                  bands={activeForecastBands}
                  varietyLabel={VARIETY_META[selectedVariety].name}
                  regionLabel={REGION_META[effectiveRegion].shortName}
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
                      className="flex-1 bg-white rounded-2xl p-4 border border-gray-200/80 shadow-2xs flex flex-col justify-center"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
                          Dự báo +{b.horizonDays} Ngày (
                          {formatDateVi(b.targetDate)})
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="rounded-xl bg-white border border-gray-200/80 p-4 shadow-2xs">
              <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                Sức tiêu thụ chợ Trung Quốc
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                {report.chinaArrivalSummary}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-gray-200/80 p-4 shadow-2xs">
              <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
                Thông quan cửa khẩu
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                {report.borderSummary}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-gray-200/80 p-4 shadow-2xs">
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

      {/* =====================================================================
          5. SECTION THỜI TIẾT 18 HUYỆN — NỀN TRẮNG (#FFFFFF)
         ===================================================================== */}
      <div className="bg-white border-y border-gray-200/80 py-12 sm:py-14 px-4 sm:px-6">
        <div className="container mx-auto max-w-6xl">
          <DistrictWeatherGrid
            districts={districtsWeather}
            localSupplyOutlooks={localSupplyOutlooks}
          />
        </div>
      </div>

      {/* =====================================================================
          6. SECTION NGUỒN THÔNG TIN CÔNG KHAI — NỀN KEM DỊU (#F2F4DE)
         ===================================================================== */}
      <div className="bg-cream py-12 sm:py-14 px-4 sm:px-6">
        <div className="container mx-auto max-w-6xl">
          <CitationsVault citations={citations} />
        </div>
      </div>

      {/* =====================================================================
          7. SECTION ĐÁNH GIÁ BẢN TIN & ĐĂNG KÝ NHẬN TIN SÁNG — NỀN TRẮNG (#FFFFFF)
         ===================================================================== */}
      <CommunityEngagementSection reportDate={report.reportDate} />

      {/* Thanh nổi nhỏ gọn riêng cho điện thoại khi người xem đang ở đầu trang (tự ẩn ngay khi chạm tới mục Giá nhà vườn) */}
      <div
        className={`md:hidden fixed bottom-3.5 inset-x-3.5 z-40 transition-all duration-300 ${
          showMobileOrchardCue
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={() => jumpToOrchard(defaultRegion)}
          className="w-full rounded-2xl bg-dark/95 backdrop-blur-md text-white border border-secondary/45 shadow-xl px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-secondary truncate">
              🌾 Giá ước tính tại vườn (8/2, 7/3...) nằm bên dưới
            </div>
            <div className="text-[11px] text-white/80 truncate mt-0.5 tabular-nums">
              {REGION_META[defaultRegion].shortName} 7/3:{" "}
              {[
                getOrchard73PreviewShort(vnPrices, defaultRegion, "monthong")
                  ? `Thái ${getOrchard73PreviewShort(
                      vnPrices,
                      defaultRegion,
                      "monthong"
                    )}`
                  : null,
                getOrchard73PreviewShort(vnPrices, defaultRegion, "ri6")
                  ? `Ri6 ${getOrchard73PreviewShort(
                      vnPrices,
                      defaultRegion,
                      "ri6"
                    )}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}{" "}
              đ/kg
            </div>
          </div>
          <span className="shrink-0 bg-secondary text-dark font-extrabold text-xs px-3 py-1.5 rounded-xl whitespace-nowrap">
            Tính ngay ↓
          </span>
        </button>
      </div>
    </main>
  );
}
