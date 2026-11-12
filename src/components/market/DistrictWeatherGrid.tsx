"use client";

import { useState } from "react";
import {
  HARVEST_STAGE_LABELS,
  REGION_META,
  SUPPLY_CONDITION_META,
  type HarvestStage,
  type RegionCode,
  type SupplyCondition,
} from "@/db/constants";
import type { EnrichedDistrictWeather } from "@/lib/queries";

interface LocalSupplyRow {
  id: number;
  region: string;
  districtCode: string | null;
  variety: string | null;
  harvestStage: string;
  supplyCondition: string;
  estimatedOutputNote: string | null;
  harvestedPct: number | null;
  notes: string;
}

interface Props {
  districts: EnrichedDistrictWeather[];
  localSupplyOutlooks: LocalSupplyRow[];
}

type FilterTab = "all_vn" | RegionCode | "china_hub";

export function DistrictWeatherGrid({ districts, localSupplyOutlooks }: Props) {
  const [filter, setFilter] = useState<FilterTab>("all_vn");

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: "all_vn", label: "Tất cả 18 Huyện Vùng Trồng" },
    { id: "mien_tay", label: "Miền Tây (6 huyện)" },
    { id: "mien_dong", label: "Miền Đông (6 huyện)" },
    { id: "tay_nguyen", label: "Tây Nguyên (6 huyện)" },
    { id: "china_hub", label: "Chợ Đầu Mối TQ (2 điểm)" },
  ];

  const filteredDistricts = districts.filter((d) => {
    if (filter === "all_vn") return d.country === "VN";
    return d.region === filter;
  });

  return (
    <section id="thoi-tiet" className="scroll-mt-44 lg:scroll-mt-24 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
            Vi khí hậu cấp huyện & Nguồn cung địa phương
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-dark">
            Thời Tiết 18 Huyện Trọng Điểm & Trạng Thái Nguồn Cung
          </h2>
          <p className="text-gray-600 text-sm mt-1 max-w-3xl">
            Thay vì chỉ đo 1 điểm đại diện cho cả vùng rộng lớn, hệ thống theo dõi
            riêng biệt 18 địa bàn có diện tích sầu riêng lớn nhất để nhận diện mưa
            cục bộ ảnh hưởng đến độ khô cơm và tiến độ thu hoạch.
          </p>
        </div>
      </div>

      {/* Khối tổng quan Tham số Optional: Dự báo sản lượng cung ứng từng khu vực */}
      {localSupplyOutlooks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(["mien_tay", "mien_dong", "tay_nguyen"] as RegionCode[]).map((reg) => {
            const sp = localSupplyOutlooks.find((s) => s.region === reg);
            const rMeta = REGION_META[reg];
            if (!sp) {
              return (
                <div
                  key={reg}
                  className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm"
                >
                  <div className="text-xs font-bold uppercase text-gray-400">
                    Nguồn cung địa phương • {rMeta.shortName}
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    Chưa có cập nhật sản lượng mới trong ngày.
                  </p>
                </div>
              );
            }
            const condMeta =
              SUPPLY_CONDITION_META[sp.supplyCondition as SupplyCondition];
            const stageLabel =
              HARVEST_STAGE_LABELS[sp.harvestStage as HarvestStage] ??
              sp.harvestStage;

            return (
              <div
                key={reg}
                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm border-l-4 border-l-primary"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-bold text-dark text-base">
                    Cung ứng: {rMeta.shortName}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      sp.harvestStage === "off_season"
                        ? "bg-gray-100 text-gray-600 border border-gray-200"
                        : sp.supplyCondition === "scarce" ||
                          sp.supplyCondition === "tight"
                        ? "bg-[#fef6e0] text-[#8a6508] border border-secondary/40"
                        : sp.supplyCondition === "glut" ||
                          sp.supplyCondition === "abundant"
                        ? "bg-[#fdf2f4] text-accent border border-accent/20"
                        : "bg-cream text-primary"
                    }`}
                  >
                    {sp.harvestStage === "off_season"
                      ? "Ngoài vụ thu hoạch"
                      : condMeta?.label ?? sp.supplyCondition}
                  </span>
                </div>
                <div className="text-xs font-semibold text-primary mb-1.5">
                  Giai đoạn: {stageLabel}
                  {sp.harvestedPct !== null &&
                    ` • Đã thu ~${sp.harvestedPct}% diện tích vụ`}
                </div>
                {sp.estimatedOutputNote && (
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {sp.estimatedOutputNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Filter Pills đồng bộ chuẩn MenuClient của anh2ti-portal */}
      <div className="flex gap-2 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
              filter === tab.id
                ? "bg-primary text-white shadow-sm"
                : "bg-white text-primary border border-primary hover:bg-white/80"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lưới thẻ 18 huyện */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDistricts.map((d) => {
          const isHeavyRain = d.rainNext5dMm >= 65 || d.heavyRainDaysNext5d >= 2;
          const isModerateRain = !isHeavyRain && d.rainNext5dMm >= 35;

          return (
            <div
              key={d.code}
              className="bg-gray-50/65 rounded-2xl p-5 border border-gray-200/80 hover:bg-white hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {d.province}
                    </span>
                    <h3 className="font-bold text-dark text-lg leading-snug">
                      {d.name}
                    </h3>
                  </div>
                  {d.country === "VN" && (
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                        d.isActiveNow
                          ? "bg-[#eef5eb] text-primary border border-primary/25"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {d.isActiveNow ? "Có lịch thu hoạch" : "Ngoài kỳ thu chính"}
                    </span>
                  )}
                </div>

                {d.country === "VN" && (
                  <div className="mt-1.5 text-xs text-gray-500 tabular-nums">
                    Quy mô vùng trồng: ~{d.acreageHa.toLocaleString("vi-VN")} ha • ~
                    {d.annualTonsEst.toLocaleString("vi-VN")} tấn/năm
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-gray-100 text-center">
                  <div className="bg-cream/50 rounded-xl p-2">
                    <div className="text-[11px] text-gray-500">Mưa 3N qua</div>
                    <div className="font-bold text-dark text-sm tabular-nums mt-0.5">
                      {d.rainPast3dMm} mm
                    </div>
                  </div>
                  <div
                    className={`rounded-xl p-2 ${
                      isHeavyRain
                        ? "bg-[#fdf2f4] border border-accent/25"
                        : isModerateRain
                        ? "bg-[#fef8e6] border border-secondary/35"
                        : "bg-[#eef5eb]"
                    }`}
                  >
                    <div className="text-[11px] text-gray-600">Dự báo 5N tới</div>
                    <div
                      className={`font-extrabold text-sm tabular-nums mt-0.5 ${
                        isHeavyRain
                          ? "text-accent"
                          : isModerateRain
                          ? "text-[#946b06]"
                          : "text-primary"
                      }`}
                    >
                      {d.rainNext5dMm} mm
                    </div>
                  </div>
                  <div className="bg-cream/50 rounded-xl p-2">
                    <div className="text-[11px] text-gray-500">Độ ẩm / Nhiệt</div>
                    <div className="font-bold text-dark text-xs tabular-nums mt-1">
                      {d.avgHumidityPct}% • {Math.round(d.tempMinC)}–{Math.round(d.tempMaxC)}°C
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-semibold ${
                    isHeavyRain ? "text-accent" : "text-gray-600"
                  }`}
                >
                  {d.weatherSummary}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

