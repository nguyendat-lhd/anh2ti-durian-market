"use client";

import type { EnrichedForecastBand } from "@/lib/queries";

interface Props {
  currentDate: string;
  currentWarehouseAvgVnd: number | null;
  fairValueWarehouseVnd: number;
  bands: EnrichedForecastBand[];
  varietyLabel: string;
  regionLabel: string;
  gradeLabel: string;
}

function formatShortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function formatK(vnd: number): string {
  return `${(vnd / 1000).toFixed(1).replace(/\.0$/, "")}k`;
}

export function ForecastBandChart({
  currentDate,
  currentWarehouseAvgVnd,
  fairValueWarehouseVnd,
  bands,
  varietyLabel,
  regionLabel,
  gradeLabel,
}: Props) {
  const sortedBands = [...bands].sort((a, b) => a.horizonDays - b.horizonDays);
  const startPrice = currentWarehouseAvgVnd ?? fairValueWarehouseVnd;

  const points = [
    {
      label: `Hôm nay (${formatShortDate(currentDate)})`,
      subLabel: currentWarehouseAvgVnd ? "Giá kho thực tế" : "Neo Hòa vốn TQ",
      low: startPrice,
      base: startPrice,
      high: startPrice,
    },
    ...sortedBands.map((b) => ({
      label: `+${b.horizonDays} Ngày (${formatShortDate(b.targetDate)})`,
      subLabel: `Khung dự báo ${b.horizonDays}N`,
      low: b.lowVnd,
      base: b.baseVnd,
      high: b.highVnd,
    })),
  ];

  const allValues = [
    fairValueWarehouseVnd,
    ...points.flatMap((p) => [p.low, p.base, p.high]),
  ];
  const minVal = Math.floor((Math.min(...allValues) - 5000) / 5000) * 5000;
  const maxVal = Math.ceil((Math.max(...allValues) + 5000) / 5000) * 5000;
  const range = Math.max(10000, maxVal - minVal);

  const width = 760;
  const height = 290;
  const padLeft = 64;
  const padRight = 40;
  const padTop = 34;
  const padBottom = 56;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xAt = (idx: number) =>
    padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
  const yAt = (val: number) =>
    padTop + (1 - (val - minVal) / range) * plotH;

  // Vùng quạt dự báo (Confidence Fan Polygon)
  const upperCoords = points.map((p, i) => `${xAt(i)},${yAt(p.high)}`);
  const lowerCoordsReversed = [...points]
    .reverse()
    .map((p, revIdx) => {
      const origIdx = points.length - 1 - revIdx;
      return `${xAt(origIdx)},${yAt(p.low)}`;
    });
  const fanPolygonPoints = [...upperCoords, ...lowerCoordsReversed].join(" ");

  const basePolyline = points
    .map((p, i) => `${xAt(i)},${yAt(p.base)}`)
    .join(" ");
  const highPolyline = points
    .map((p, i) => `${xAt(i)},${yAt(p.high)}`)
    .join(" ");
  const lowPolyline = points
    .map((p, i) => `${xAt(i)},${yAt(p.low)}`)
    .join(" ");

  const fairY = yAt(fairValueWarehouseVnd);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    Math.round(minVal + t * range)
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h4 className="font-bold text-dark text-base sm:text-lg">
            Biểu đồ Quạt Khung Giá Dự Báo 3 – 5 – 7 Ngày ({regionLabel})
          </h4>
          <p className="text-xs sm:text-sm text-gray-500">
            {varietyLabel} • {gradeLabel} • Đơn vị: VNĐ/kg (tại kho đóng gói)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-primary">
            <span className="w-3 h-1 bg-primary rounded-full inline-block" />
            Kịch bản Cơ sở
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-600">
            <span className="w-3 h-3 rounded-sm bg-primary/15 border border-primary/30 inline-block" />
            Biên Thận trọng – Tích cực
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#9a7209]">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-secondary inline-block" />
            Hòa vốn TQ ({formatK(fairValueWarehouseVnd)})
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[560px] h-auto select-none"
          role="img"
          aria-label="Biểu đồ khung giá dự báo 3 đến 7 ngày"
        >
          {/* Grid lines */}
          {yTicks.map((tick, idx) => {
            const y = yAt(tick);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#f1f3e6"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-500 text-[11px] font-medium tabular-nums"
                >
                  {formatK(tick)}
                </text>
              </g>
            );
          })}

          {/* Đường tham chiếu Giá Hòa Vốn Quy Đổi từ Chợ TQ */}
          <line
            x1={padLeft}
            y1={fairY}
            x2={width - padRight}
            y2={fairY}
            stroke="#DEAA21"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <rect
            x={width - padRight - 134}
            y={fairY - 19}
            width={134}
            height={17}
            rx={4}
            fill="#FEF9E7"
            stroke="#DEAA21"
            strokeWidth={0.8}
          />
          <text
            x={width - padRight - 67}
            y={fairY - 7}
            textAnchor="middle"
            className="fill-[#7c5b08] text-[10px] font-bold tabular-nums"
          >
            Hòa vốn TQ: {fairValueWarehouseVnd.toLocaleString("vi-VN")}đ
          </text>

          {/* Dải quạt dự báo (Confidence Fan) */}
          <polygon points={fanPolygonPoints} fill="rgba(43, 74, 33, 0.14)" />
          <polyline
            fill="none"
            stroke="rgba(43, 74, 33, 0.35)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            points={highPolyline}
          />
          <polyline
            fill="none"
            stroke="rgba(43, 74, 33, 0.35)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            points={lowPolyline}
          />

          {/* Đường kịch bản cơ sở */}
          <polyline
            fill="none"
            stroke="#2B4A21"
            strokeWidth={3}
            points={basePolyline}
          />

          {/* Các điểm dữ liệu & nhãn trực quan */}
          {points.map((p, idx) => {
            const cx = xAt(idx);
            const cyBase = yAt(p.base);
            const cyHigh = yAt(p.high);
            const cyLow = yAt(p.low);

            return (
              <g key={idx}>
                {idx > 0 && (
                  <>
                    <line
                      x1={cx}
                      y1={cyHigh}
                      x2={cx}
                      y2={cyLow}
                      stroke="#2B4A21"
                      strokeOpacity={0.35}
                      strokeWidth={2}
                    />
                    <circle cx={cx} cy={cyHigh} r={3.5} fill="#2B4A21" fillOpacity={0.6} />
                    <circle cx={cx} cy={cyLow} r={3.5} fill="#2B4A21" fillOpacity={0.6} />
                    <text
                      x={cx}
                      y={cyHigh - 8}
                      textAnchor="middle"
                      className="fill-gray-600 text-[10px] font-semibold tabular-nums"
                    >
                      {formatK(p.high)}
                    </text>
                    <text
                      x={cx}
                      y={cyLow + 14}
                      textAnchor="middle"
                      className="fill-gray-600 text-[10px] font-semibold tabular-nums"
                    >
                      {formatK(p.low)}
                    </text>
                  </>
                )}

                <circle
                  cx={cx}
                  cy={cyBase}
                  r={idx === 0 ? 6 : 5.5}
                  fill={idx === 0 ? "#DEAA21" : "#2B4A21"}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <text
                  x={cx}
                  y={idx === 0 ? cyBase - 11 : cyBase - 8}
                  textAnchor={idx === 0 ? "start" : "middle"}
                  dx={idx === 0 ? -12 : 18}
                  className="fill-dark text-[11px] font-extrabold tabular-nums"
                >
                  {formatK(p.base)}
                </text>

                <text
                  x={cx}
                  y={height - 26}
                  textAnchor="middle"
                  className="fill-dark text-[11px] font-bold"
                >
                  {p.label}
                </text>
                <text
                  x={cx}
                  y={height - 11}
                  textAnchor="middle"
                  className="fill-gray-500 text-[10px]"
                >
                  {p.subLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

