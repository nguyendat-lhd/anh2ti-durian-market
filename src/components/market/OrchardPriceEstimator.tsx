"use client";

import { useState } from "react";
import {
  REGION_META,
  VARIETY_META,
  type RegionCode,
  type VarietyCode,
} from "@/db/constants";
import type { EnrichedRegionalPrice } from "@/lib/queries";
import { PriceDeltaBadge } from "./PriceDeltaBadge";
import {
  ORCHARD_PRESETS,
  computeOrchardReferenceBand,
  formatLocalOrchardRatioLabel,
  type OrchardGradePrices,
} from "@/lib/engine/orchard-reference";

interface OrchardPriceEstimatorProps {
  activeRegions: RegionCode[];
  vnPrices: EnrichedRegionalPrice[];
}

function formatVndBand(low: number, high: number): string {
  return `${low.toLocaleString("vi-VN")} – ${high.toLocaleString("vi-VN")}`;
}

function formatMillionBand(
  lowVndPerKg: number,
  highVndPerKg: number,
  tons: number
): string {
  const kg = tons * 1000;
  const lowMil = (lowVndPerKg * kg) / 1_000_000;
  const highMil = (highVndPerKg * kg) / 1_000_000;
  const fmt = (n: number) =>
    n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return `${fmt(lowMil)} – ${fmt(highMil)} triệu đ`;
}

export function OrchardPriceEstimator({
  activeRegions,
  vnPrices,
}: OrchardPriceEstimatorProps) {
  const defaultRegion: RegionCode = activeRegions[0] ?? "mien_tay";

  const [region, setRegion] = useState<RegionCode>(defaultRegion);
  const [variety, setVariety] = useState<VarietyCode>("monthong");
  const [pctA, setPctA] = useState<number>(70);
  const [pctB, setPctB] = useState<number>(20);
  const [activePresetId, setActivePresetId] = useState<string>("7_3");
  const [selectedTons, setSelectedTons] = useState<number>(3);

  const effectiveRegion = activeRegions.includes(region)
    ? region
    : defaultRegion;

  const pctC = Math.max(0, 100 - pctA - pctB);

  const findRow = (grade: "A" | "B" | "C_kem") =>
    vnPrices.find(
      (p) =>
        p.region === effectiveRegion &&
        p.variety === variety &&
        p.grade === grade
    );

  const rowA = findRow("A");
  const rowB = findRow("B");
  const rowC = findRow("C_kem");

  if (!rowA || rowA.warehousePriceAvg === null) {
    return null;
  }

  const gradePrices: OrchardGradePrices = {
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
    gradeBChangeVnd: rowB?.changeVsPrevVnd ?? Math.round(rowA.changeVsPrevVnd * 0.7),
    gradeCChangeVnd: rowC?.changeVsPrevVnd ?? 0,
  };

  const customBand = computeOrchardReferenceBand(gradePrices, {
    pctA,
    pctB,
    pctC,
  });

  const localRatioLabel = formatLocalOrchardRatioLabel(pctA);

  const handleSelectPreset = (id: string, nextA: number, nextB: number) => {
    setActivePresetId(id);
    setPctA(nextA);
    setPctB(nextB);
  };

  const handleChangeA = (nextA: number) => {
    setActivePresetId("custom");
    const clampedA = Math.min(90, Math.max(10, nextA));
    const adjustedB = clampedA + pctB > 100 ? 100 - clampedA : pctB;
    setPctA(clampedA);
    setPctB(adjustedB);
  };

  const handleChangeB = (nextB: number) => {
    setActivePresetId("custom");
    const maxAllowedB = 100 - pctA;
    setPctB(Math.min(maxAllowedB, Math.max(0, nextB)));
  };

  return (
    <section
      id="gia-vuon-tham-khao"
      className="bg-white border-y border-gray-200/80 py-12 sm:py-14 px-4 sm:px-6 scroll-mt-16"
    >
      <div className="container mx-auto max-w-6xl space-y-6">
        {/* Đầu mục & Bộ chọn Khu vực / Loại sầu */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-cream px-3 py-1 rounded-full border border-primary/20 mb-2">
              Tiện ích ước lượng cho nhà vườn
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-dark">
              Khung Giá Tham Khảo Tại Vườn Theo Tỉ Lệ Trái (8/2, 7/3, 6/4...)
            </h2>
            <p className="text-sm text-gray-600 mt-1 max-w-2xl">
              Tra nhanh khung giá tham khảo theo cách gọi tỉ lệ trái quen thuộc
              tại địa phương (8/2, 7/3, 6/4, 5/5) để nhà vườn dễ hình dung khi
              thương lượng mà không phải nhẩm tính tay.
            </p>
          </div>

          {/* Chọn Vùng (nếu > 1 vùng) & Chọn Giống */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeRegions.length > 1 && (
              <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-full">
                {activeRegions.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegion(r)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                      effectiveRegion === r
                        ? "bg-primary text-white shadow-2xs"
                        : "text-gray-700 hover:text-dark"
                    }`}
                  >
                    {REGION_META[r].shortName}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-full">
              {(["monthong", "ri6"] as VarietyCode[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVariety(v)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                    variety === v
                      ? "bg-secondary text-dark shadow-2xs"
                      : "text-gray-700 hover:text-dark"
                  }`}
                >
                  {v === "monthong" ? "Sầu Thái (Monthong)" : "Sầu Ri6"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bố cục 12 cột: 7 cột cho 4 Mức Vườn 8/2 - 7/3 - 6/4 - 5/5 + 5 cột Thanh kéo tùy chỉnh */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* CỘT TRÁI (7 CỘT): 4 MỨC VƯỜN THEO NGÔN NGỮ ĐỊA PHƯƠNG */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {ORCHARD_PRESETS.map((preset) => {
                const band = computeOrchardReferenceBand(gradePrices, {
                  pctA: preset.pctA,
                  pctB: preset.pctB,
                  pctC: preset.pctC,
                });
                const isSelected = activePresetId === preset.id;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      handleSelectPreset(preset.id, preset.pctA, preset.pctB)
                    }
                    className={`text-left rounded-2xl p-4 sm:p-5 border transition cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? "bg-cream/65 border-primary ring-1 ring-primary/30 shadow-xs"
                        : "bg-gray-50/75 border-gray-200/80 hover:bg-cream/35 hover:border-primary/40"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-lg tabular-nums shrink-0 ${
                              isSelected
                                ? "bg-primary text-white"
                                : "bg-secondary/25 text-dark border border-secondary/40"
                            }`}
                          >
                            Hàng {preset.localRatioCode}
                          </span>
                          <span className="font-extrabold text-dark text-sm truncate">
                            {preset.title.replace(/^Vườn \d\/\d\s*/, "")}
                          </span>
                        </div>
                        <PriceDeltaBadge
                          currentAvg={band.midVndPerKg}
                          changeVnd={band.changeVsPrevVnd}
                        />
                      </div>

                      <p className="text-xs text-gray-500 mt-1.5 font-medium">
                        {preset.subtitle}
                      </p>

                      {/* Thanh tỉ lệ trực quan */}
                      <div className="w-full h-2 rounded-full overflow-hidden flex mt-2.5 bg-gray-200">
                        <div
                          style={{ width: `${preset.pctA}%` }}
                          className="bg-primary"
                        />
                        <div
                          style={{ width: `${preset.pctB}%` }}
                          className="bg-secondary"
                        />
                        <div
                          style={{ width: `${preset.pctC}%` }}
                          className="bg-gray-300"
                        />
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-gray-200/70">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                        Khung giá tham khảo ({preset.localRatioCode})
                      </div>
                      <div className="text-lg sm:text-xl font-extrabold text-primary tabular-nums mt-0.5">
                        {formatVndBand(band.lowVndPerKg, band.highVndPerKg)}{" "}
                        <span className="text-xs font-semibold text-gray-500">
                          đ/kg
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-200/70 px-4 py-3 text-xs text-gray-600 leading-relaxed">
              <strong className="text-dark">Ghi chú:</strong> Các mức{" "}
              <strong>8/2, 7/3, 6/4, 5/5</strong> trên là{" "}
              <strong>khung giá tham khảo</strong> ứng với{" "}
              <strong>
                {VARIETY_META[variety].name} (
                {REGION_META[effectiveRegion].shortName})
              </strong>{" "}
              trong ngày; giá giao dịch thực tế tùy thuộc vào mẫu trái tại vườn,
              điều kiện vận chuyển và thỏa thuận trực tiếp giữa hai bên.
            </div>
          </div>

          {/* CỘT PHẢI (5 CỘT): TÙY CHỈNH ĐÚNG TỈ LỆ TRÁI TRONG VƯỜN NHÀ MÌNH */}
          <div className="lg:col-span-5 bg-cream/55 rounded-2xl border border-primary/20 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-extrabold text-dark text-base sm:text-lg">
                  Chỉnh Theo Tỉ Lệ Vườn Nhà
                </h3>
                <span className="text-xs font-extrabold text-primary bg-white px-2.5 py-1 rounded-full border border-primary/20 tabular-nums">
                  Kiểu gọi: ~Hàng {localRatioLabel}
                </span>
              </div>

              {/* Thanh màu 3 phân khúc */}
              <div className="space-y-1.5">
                <div className="w-full h-3 rounded-full overflow-hidden flex bg-gray-200 border border-white">
                  <div
                    style={{ width: `${pctA}%` }}
                    className="bg-primary transition-all"
                  />
                  <div
                    style={{ width: `${pctB}%` }}
                    className="bg-secondary transition-all"
                  />
                  <div
                    style={{ width: `${pctC}%` }}
                    className="bg-gray-400 transition-all"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                  <span className="text-primary">Hàng Nhất (A): {pctA}%</span>
                  <span className="text-amber-800">Hàng Nhì (B): {pctB}%</span>
                  <span className="text-gray-600">Rớt/Kem: {pctC}%</span>
                </div>
              </div>

              {/* Thanh kéo tỉ lệ Hàng Nhất (Loại A) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                  <label htmlFor="slider-pct-a">
                    Tỉ lệ Hàng Nhất (Loại A)
                  </label>
                  <span className="font-extrabold text-primary tabular-nums">
                    {pctA}% (~{Math.round(pctA / 10)} phần Nhất)
                  </span>
                </div>
                <input
                  id="slider-pct-a"
                  type="range"
                  min={10}
                  max={90}
                  step={5}
                  value={pctA}
                  onChange={(e) => handleChangeA(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>

              {/* Thanh kéo tỉ lệ Hàng Nhì (Loại B) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                  <label htmlFor="slider-pct-b">Tỉ lệ Hàng Nhì (Loại B)</label>
                  <span className="font-extrabold text-amber-800 tabular-nums">
                    {pctB}% (còn {pctC}% Xô/Kem)
                  </span>
                </div>
                <input
                  id="slider-pct-b"
                  type="range"
                  min={0}
                  max={Math.max(0, 100 - pctA)}
                  step={5}
                  value={pctB}
                  onChange={(e) => handleChangeB(Number(e.target.value))}
                  className="w-full accent-secondary cursor-pointer"
                />
              </div>
            </div>

            {/* Khung kết quả tham khảo */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-primary/20 shadow-xs space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Khung giá tham khảo (~{localRatioLabel})
                  </span>
                  <PriceDeltaBadge
                    currentAvg={customBand.midVndPerKg}
                    changeVnd={customBand.changeVsPrevVnd}
                    showVndDiff
                  />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-primary tabular-nums mt-1.5">
                  {formatVndBand(
                    customBand.lowVndPerKg,
                    customBand.highVndPerKg
                  )}{" "}
                  <span className="text-sm font-bold text-gray-500">đ/kg</span>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-gray-600">
                    Ước lượng đợt cắt:
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 3, 5, 10].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedTons(t)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                          selectedTons === t
                            ? "bg-dark text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {t} tấn
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-gray-500">
                    Tổng trị giá tham khảo ({selectedTons} tấn):
                  </span>
                  <strong className="text-sm font-extrabold text-dark tabular-nums">
                    ~
                    {formatMillionBand(
                      customBand.lowVndPerKg,
                      customBand.highVndPerKg,
                      selectedTons
                    )}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
