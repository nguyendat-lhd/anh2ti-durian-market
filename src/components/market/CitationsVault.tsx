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

  const filters = [
    { id: "ALL", label: `Tất cả nguồn (${citations.length})` },
    { id: "CN", label: "Trung Quốc (Chợ sỉ)" },
    { id: "VN", label: "Việt Nam & Cửa khẩu" },
    { id: "TH", label: "Đối thủ Thái Lan" },
    { id: "GLOBAL", label: "Khí tượng & Tỷ giá" },
  ];

  const visible =
    countryFilter === "ALL"
      ? citations
      : citations.filter((c) => c.country === countryFilter);

  const countryLabelMap: Record<string, string> = {
    CN: "Trung Quốc",
    VN: "Việt Nam",
    TH: "Thái Lan",
    GLOBAL: "Quốc tế",
  };

  return (
    <section id="nguon-dan" className="scroll-mt-24 space-y-6">
      <div>
        <span className="inline-block text-xs font-bold uppercase tracking-wider text-primary bg-white px-3 py-1 rounded-full border border-primary/20 mb-2">
          Minh bạch dữ liệu đầu vào
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-dark">
          Danh Mục Nguồn Dẫn & Bằng Chứng Gốc Trong Ngày
        </h2>
        <p className="text-gray-600 text-sm mt-1 max-w-3xl">
          Mọi thông số từ chợ đầu mối Trung Quốc, thông quan cửa khẩu Lạng Sơn,
          lịch vụ Thái Lan đến bảng giá thu mua nội địa đều ghi rõ nguồn phát
          hành và đoạn trích gốc để cả bên mua lẫn bên bán tự kiểm chứng.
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
            className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary text-white">
                    {countryLabelMap[cit.country] ?? cit.country}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-cream text-dark border border-primary/15">
                    Độ tin cậy Tier {cit.tier}
                  </span>
                </div>
                <span className="text-xs text-gray-400 tabular-nums">
                  Ngày ghi nhận: {cit.publishedDate}
                </span>
              </div>

              <h3 className="font-bold text-dark text-base">{cit.sourceName}</h3>
              <p className="text-sm text-gray-700 mt-2 leading-relaxed">
                {cit.summaryVi}
              </p>

              <blockquote className="mt-3 p-3 rounded-xl bg-gray-50 border-l-3 border-secondary text-xs text-gray-600 font-mono leading-relaxed">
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
                <span>Mở trang nguồn đối chiếu</span>
                <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

