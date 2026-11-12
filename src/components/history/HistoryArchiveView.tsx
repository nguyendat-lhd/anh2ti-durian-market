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
  DailyReportArchiveItem,
  ForecastEvaluationRow,
  HistoricalPricePoint,
} from "@/lib/queries";
import { PriceDeltaBadge } from "@/components/market/PriceDeltaBadge";
import { CommunityEngagementSection } from "@/components/market/CommunityEngagementSection";
import { HistoricalPriceChart } from "./HistoricalPriceChart";

interface HistoryArchiveViewProps {
  latestDate: string;
  dailySummaries: DailyReportArchiveItem[];
  priceSeries: HistoricalPricePoint[];
  forecastComparisons: ForecastEvaluationRow[];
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

export function HistoryArchiveView({
  latestDate,
  dailySummaries,
  priceSeries,
  forecastComparisons,
}: HistoryArchiveViewProps) {
  const regionsWithHistory = (
    ["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]
  ).filter((r) => priceSeries.some((p) => p.region === r));
  const regionsWithoutHistory = (
    ["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]
  ).filter((r) => !regionsWithHistory.includes(r));

  const defaultRegion: RegionCode = regionsWithHistory[0] ?? "mien_tay";

  const [selectedRegion, setSelectedRegion] =
    useState<RegionCode>(defaultRegion);
  const [selectedVariety, setSelectedVariety] =
    useState<VarietyCode>("monthong");
  const [selectedGrade, setSelectedGrade] = useState<GradeCode>("A");
  const [horizonFilter, setHorizonFilter] = useState<"all" | 3 | 5 | 7>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "matured" | "pending"
  >("all");

  const effectiveRegion = regionsWithHistory.includes(selectedRegion)
    ? selectedRegion
    : defaultRegion;

  const filteredSeries = priceSeries.filter(
    (p) =>
      p.region === effectiveRegion &&
      p.variety === selectedVariety &&
      p.grade === selectedGrade
  );

  const scopedComparisons = forecastComparisons.filter(
    (f) =>
      f.region === effectiveRegion &&
      f.variety === selectedVariety &&
      f.grade === selectedGrade
  );

  const visibleComparisons = scopedComparisons.filter((f) => {
    if (horizonFilter !== "all" && f.horizonDays !== horizonFilter) {
      return false;
    }
    if (statusFilter === "matured" && f.status === "pending") {
      return false;
    }
    if (statusFilter === "pending" && f.status !== "pending") {
      return false;
    }
    return true;
  });

  // Thống kê tổng quan độ khớp trên toàn bộ kỳ dự báo Loại A đã đến hạn
  const gradeAMatured = forecastComparisons.filter(
    (f) => f.grade === "A" && f.status !== "pending"
  );
  const gradeAInBand = gradeAMatured.filter((f) => f.status === "in_band");
  const inBandRatePct =
    gradeAMatured.length > 0
      ? Math.round((gradeAInBand.length / gradeAMatured.length) * 100)
      : null;

  return (
    <main className="flex-1">
      {/* =====================================================================
          HERO LỊCH SỬ & ĐỐI CHIẾU
         ===================================================================== */}
      <section className="bg-primary text-white py-10 sm:py-12 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full bg-secondary blur-3xl" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white blur-3xl" />
        </div>

        <div className="container mx-auto max-w-6xl relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary hover:underline mb-3"
              >
                ← Quay lại bảng giá chính hôm nay ({formatDateVi(latestDate)})
              </Link>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                Lịch Sử Giá & Đối Chiếu Dự Báo
              </h1>
              <p className="text-sm sm:text-base text-white/85 mt-1.5 max-w-2xl">
                Lưu trữ toàn bộ bản tin hàng ngày và tự động đối chiếu các khung
                dự báo 3 – 5 – 7 ngày trước đây với mức giá thực tế khi đến kỳ.
              </p>
            </div>

            {/* 3 Thẻ chỉ số tổng kết nhỏ gọn */}
            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="bg-dark/40 border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[11px] text-white/70 font-medium">
                  Bản tin lưu trữ
                </div>
                <div className="text-xl font-extrabold text-secondary tabular-nums mt-0.5">
                  {dailySummaries.length} ngày
                </div>
              </div>
              <div className="bg-dark/40 border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[11px] text-white/70 font-medium">
                  Kỳ đã đối chiếu
                </div>
                <div className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                  {gradeAMatured.length} kỳ
                </div>
              </div>
              <div className="bg-dark/40 border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[11px] text-white/70 font-medium">
                  Khớp trong khung
                </div>
                <div className="text-xl font-extrabold text-emerald-300 tabular-nums mt-0.5">
                  {inBandRatePct !== null ? `${inBandRatePct}%` : "Chờ đến kỳ"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          1. BỘ LỌC & BIỂU ĐỒ DIỄN BIẾN GIÁ — NỀN KEM (#F2F4DE)
         ===================================================================== */}
      <div className="bg-cream py-10 sm:py-12 px-4 sm:px-6">
        <div className="container mx-auto max-w-6xl space-y-6">
          {/* Thanh bộ lọc chung cho Biểu đồ diễn biến & Bảng đối chiếu dự báo */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase text-gray-500 mr-1">
                Khu vực:
              </span>
              {regionsWithHistory.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRegion(r)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    effectiveRegion === r
                      ? "bg-primary text-white"
                      : "bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {REGION_META[r].shortName}
                </button>
              ))}
              {regionsWithoutHistory.length > 0 && (
                <span className="text-xs text-gray-400 italic ml-1">
                  (Chưa có dữ liệu:{" "}
                  {regionsWithoutHistory
                    .map((r) => REGION_META[r].shortName)
                    .join(", ")}
                  )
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
                      : "bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100"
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
                      : "bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {GRADE_SHORT_LABELS[g]}
                </button>
              ))}
            </div>
          </div>

          <section id="dien-bien-gia" className="scroll-mt-20">
            <HistoricalPriceChart
              points={filteredSeries}
              regionLabel={REGION_META[effectiveRegion].shortName}
              varietyLabel={VARIETY_META[selectedVariety].name}
              gradeLabel={GRADE_SHORT_LABELS[selectedGrade]}
            />
          </section>
        </div>
      </div>

      {/* =====================================================================
          2. BẢNG ĐỐI CHIẾU DỰ BÁO CŨ VS. GIÁ THỰC TẾ — NỀN TRẮNG (#FFFFFF)
         ===================================================================== */}
      <section
        id="doi-chieu-du-bao"
        className="bg-white border-y border-gray-200/80 py-12 px-4 sm:px-6 scroll-mt-16"
      >
        <div className="container mx-auto max-w-6xl space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-cream px-3 py-1 rounded-full border border-primary/20 mb-2">
                Minh bạch kết quả dự báo
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-dark">
                Đối Chiếu Khung Dự Báo Cũ vs. Giá Thực Tế
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Đang hiển thị cho:{" "}
                <strong className="text-dark">
                  {REGION_META[effectiveRegion].shortName} •{" "}
                  {VARIETY_META[selectedVariety].name} •{" "}
                  {GRADE_SHORT_LABELS[selectedGrade]}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "matured", label: "Đã có giá thực tế" },
                  { id: "pending", label: "Chờ đến hạn" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    statusFilter === st.id
                      ? "bg-primary text-white"
                      : "bg-white text-gray-700 border border-gray-200 hover:bg-white/80"
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <span className="text-gray-300 hidden sm:inline">|</span>

              {(
                [
                  { id: "all", label: "Mọi kỳ hạn" },
                  { id: 3, label: "+3 Ngày" },
                  { id: 5, label: "+5 Ngày" },
                  { id: 7, label: "+7 Ngày" },
                ] as const
              ).map((hz) => (
                <button
                  key={String(hz.id)}
                  type="button"
                  onClick={() => setHorizonFilter(hz.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    horizonFilter === hz.id
                      ? "bg-dark text-white"
                      : "bg-white text-gray-700 border border-gray-200 hover:bg-white/80"
                  }`}
                >
                  {hz.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-gray-200/80 overflow-hidden">
            {visibleComparisons.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                Chưa có kỳ dự báo nào khớp với bộ lọc hiện tại. Khi các mốc +3,
                +5, +7 ngày đến hạn và được cập nhật bản tin mới, kết quả đối
                chiếu thực tế sẽ tự động hiển thị tại đây.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase tracking-wider text-gray-500 bg-gray-50/70">
                      <th className="py-3.5 px-5 font-bold whitespace-nowrap">
                        Ngày lập dự báo
                      </th>
                      <th className="py-3.5 px-4 font-bold whitespace-nowrap">
                        Kỳ hạn → Ngày mục tiêu
                      </th>
                      <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">
                        Giá TB lúc lập
                      </th>
                      <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">
                        Khung dự báo công bố
                      </th>
                      <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">
                        Giá TB thực tế
                      </th>
                      <th className="py-3.5 px-5 font-bold text-right whitespace-nowrap">
                        Kết quả đối chiếu
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 tabular-nums">
                    {visibleComparisons.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-cream/35 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-bold whitespace-nowrap">
                          <Link
                            href={`/lich-su/${row.reportDate}`}
                            className="text-primary hover:underline"
                          >
                            {formatDateVi(row.reportDate)}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-block text-xs font-extrabold px-2 py-0.5 rounded bg-cream text-dark mr-2">
                            +{row.horizonDays}N
                          </span>
                          <span className="font-semibold text-gray-700">
                            {formatDateVi(row.targetDate)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-gray-600 whitespace-nowrap">
                          {row.originPriceAvgVnd
                            ? `${row.originPriceAvgVnd.toLocaleString("vi-VN")} đ`
                            : "--"}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-bold text-dark">
                            {row.lowVnd.toLocaleString("vi-VN")} –{" "}
                            {row.highVnd.toLocaleString("vi-VN")} đ
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Trung tâm: {row.baseVnd.toLocaleString("vi-VN")} đ
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {row.actualPriceAvgVnd !== null ? (
                            <div>
                              <Link
                                href={`/lich-su/${row.targetDate}`}
                                className="font-extrabold text-dark hover:text-primary hover:underline"
                              >
                                {row.actualPriceAvgVnd.toLocaleString("vi-VN")} đ
                              </Link>
                              {row.errorFromBaseVnd !== null && (
                                <div className="text-[11px] text-gray-500">
                                  Lệch trung tâm:{" "}
                                  {row.errorFromBaseVnd > 0 ? "+" : ""}
                                  {row.errorFromBaseVnd.toLocaleString("vi-VN")}{" "}
                                  đ
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic">
                              Chưa đến ngày {formatDateVi(row.targetDate)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {row.status === "in_band" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ✓ Khớp trong khung
                            </span>
                          )}
                          {row.status === "above_band" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              ▲ Vượt khung cao
                            </span>
                          )}
                          {row.status === "below_band" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                              ▼ Thấp hơn khung
                            </span>
                          )}
                          {row.status === "pending" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                              ⏳ Chờ đối chiếu
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. KHO LƯU TRỮ BẢN TIN THEO TỪNG NGÀY — NỀN XANH KEM DỊU (#E9EEDD)
         ===================================================================== */}
      <section
        id="kho-ban-tin"
        className="bg-[#e9eedd] py-12 sm:py-14 px-4 sm:px-6 scroll-mt-16"
      >
        <div className="container mx-auto max-w-6xl space-y-5">
          <div>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
              Lưu trữ hàng ngày
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-dark">
              Xem Lại Nguyên Bản Tin Từng Ngày
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Chọn một ngày bất kỳ để mở lại đầy đủ bảng giá, biểu đồ dự báo 3 –
              5 – 7 ngày, thời tiết 18 huyện và nguồn dẫn của đúng ngày hôm đó.
            </p>
          </div>

          <div className="space-y-4">
            {dailySummaries.map((item) => (
              <div
                key={item.reportDate}
                className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6 flex flex-col gap-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-base sm:text-lg font-extrabold text-primary tabular-nums">
                        Ngày {formatDateVi(item.reportDate)}
                      </span>
                      {item.reportDate === latestDate && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-secondary text-dark">
                          Mới nhất
                        </span>
                      )}
                      <span className="text-xs text-gray-500">
                        • Cửa khẩu: {item.borderStatusLabel} • 1 CNY ={" "}
                        {item.cnyVndRate.toLocaleString("vi-VN")} đ
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-dark">
                      {item.marketHeadline}
                    </p>
                  </div>

                  <Link
                    href={`/lich-su/${item.reportDate}`}
                    className="inline-flex items-center justify-center bg-primary hover:bg-primary-hover text-white px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors shrink-0 self-start md:self-auto"
                  >
                    Xem nguyên bản tin & dự báo →
                  </Link>
                </div>

                {/* Tóm tắt nhanh giá Loại A các vùng có dữ liệu trong ngày đó */}
                <div
                  className={`grid grid-cols-1 gap-3 ${
                    item.headlinePrices.length === 1
                      ? "md:grid-cols-1"
                      : item.headlinePrices.length === 2
                      ? "md:grid-cols-2"
                      : "md:grid-cols-3"
                  }`}
                >
                  {item.headlinePrices.map((hp) => (
                    <div
                      key={hp.region}
                      className="rounded-xl bg-gray-50 border border-gray-200/70 p-3.5 text-xs space-y-2 tabular-nums"
                    >
                      <div className="font-extrabold text-dark text-sm">
                        {REGION_META[hp.region].shortName}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-600 font-medium">
                          Sầu Thái (A):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-dark">
                            {formatPriceRange(hp.monthongMin, hp.monthongMax)}
                          </span>
                          <PriceDeltaBadge
                            currentAvg={hp.monthongAvg}
                            changeVnd={hp.monthongChange}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-600 font-medium">
                          Sầu Ri6 (A):
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-dark">
                            {formatPriceRange(hp.ri6Min, hp.ri6Max)}
                          </span>
                          <PriceDeltaBadge
                            currentAvg={hp.ri6Avg}
                            changeVnd={hp.ri6Change}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {item.inactiveRegions.length > 0 && (
                  <div className="text-xs text-gray-500 pt-1">
                    Ghi chú: Khu vực{" "}
                    <strong className="text-gray-700">
                      {item.inactiveRegions
                        .map((ir) => REGION_META[ir.region].shortName)
                        .join(", ")}
                    </strong>{" "}
                    không có dữ liệu thu mua trong ngày này.
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {latestDate && <CommunityEngagementSection reportDate={latestDate} />}
    </main>
  );
}

