"use client";

import { useState } from "react";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/20/solid";

interface CitationRow {
  id: number;
  sourceName: string;
  country: string;
  tier: number;
  category: string;
  url: string;
  publishedDate: string;
  rawSnippet: string;
  summaryVi: string;
}

interface Props {
  citations: CitationRow[];
}

export function CitationsVault({ citations }: Props) {
  const [countryFilter, setCountryFilter] = useState<string>("ALL");

  // Chỉ hiển thị các nguồn công khai mà người xem có thể tự bấm vào xác thực được (tier 1 & tier 2 có URL hợp lệ)
  const verifiableCitations = citations.filter(
    (c) => c.tier <= 2 && c.url.startsWith("http")
  );

  const filters = [
    { id: "ALL", label: `Tất cả nguồn công khai (${verifiableCitations.length})` },
    { id: "CN", label: "Chợ đầu mối Trung Quốc" },
    { id: "VN", label: "Việt Nam & Cửa khẩu" },
    { id: "TH", label: "Thị trường Thái Lan" },
    { id: "GLOBAL", label: "Khí tượng & Tỷ giá" },
  ];

  const visible =
    countryFilter === "ALL"
      ? verifiableCitations
      : verifiableCitations.filter((c) => c.country === countryFilter);

  const countryLabelMap: Record<string, string> = {
    CN: "Trung Quốc",
    VN: "Việt Nam",
    TH: "Thái Lan",
    GLOBAL: "Quốc tế",
  };

  return (
    <section id="nguon-tin" className="scroll-mt-44 lg:scroll-mt-24 space-y-5">
      <div>
        <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
          Dẫn chứng công khai
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-dark">
          Nguồn Thông Tin Công Khai Có Thể Xác Thực
        </h2>
        <p className="text-gray-600 text-sm mt-1 max-w-3xl">
          Danh sách các cổng dữ liệu chợ đầu mối, thông tin cửa khẩu, báo chí
          ngành hàng và trạm khí tượng công khai để người xem trực tiếp tra cứu,
          đối chiếu.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setCountryFilter(f.id)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
              countryFilter === f.id
                ? "bg-primary text-white shadow-sm"
                : "bg-white text-primary border border-primary hover:bg-white/80"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((cit) => (
          <div
            key={cit.id}
            className="bg-white rounded-2xl p-5 shadow-xs border border-gray-200/80 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary text-white">
                  {countryLabelMap[cit.country] ?? cit.country}
                </span>
                <span className="text-xs text-gray-400 tabular-nums">
                  Cập nhật: {cit.publishedDate}
                </span>
              </div>

              <h3 className="font-bold text-dark text-base">{cit.sourceName}</h3>
              <p className="text-sm text-gray-700 mt-1.5 leading-relaxed">
                {cit.summaryVi}
              </p>

              <blockquote className="mt-3 p-3 rounded-xl bg-gray-50 border-l-3 border-secondary text-xs text-gray-600 leading-relaxed">
                “{cit.rawSnippet}”
              </blockquote>
            </div>

            <div className="pt-2 border-t border-gray-100 flex justify-end">
              <a
                href={cit.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary-hover hover:underline"
              >
                <span>Xác thực tại nguồn gốc</span>
                <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
