"use client";

import type { HistoricalPricePoint } from "@/lib/queries";

interface HistoricalPriceChartProps {
  points: HistoricalPricePoint[];
  regionLabel: string;
  varietyLabel: string;
  gradeLabel: string;
}

function formatShortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function formatK(vnd: number): string {
  return `${(vnd / 1000).toFixed(1).replace(/\.0$/, "")}k`;
}

export function HistoricalPriceChart({
  points,
  regionLabel,
  varietyLabel,
  gradeLabel,
}: HistoricalPriceChartProps) {
  const validPoints = points.filter((p) => p.warehousePriceAvg !== null);

  if (validPoints.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-sm text-gray-500">
        Chưa có dữ liệu giá thực tế cho lựa chọn này.
      </div>
    );
  }

  const recentPoints = validPoints.slice(-30);

  const allNums = recentPoints.flatMap((p) => [
    p.warehousePriceMin ?? p.warehousePriceAvg!,
    p.warehousePriceAvg!,
    p.warehousePriceMax ?? p.warehousePriceAvg!,
    ...(p.farmgatePriceAvg ? [p.farmgatePriceAvg] : []),
  ]);

  const minVal = Math.floor((Math.min(...allNums) - 5000) / 5000) * 5000;
  const maxVal = Math.ceil((Math.max(...allNums) + 5000) / 5000) * 5000;
  const range = Math.max(10000, maxVal - minVal);

  const width = 820;
  const height = 270;
  const padLeft = 64;
  const padRight = 36;
  const padTop = 30;
  const padBottom = 48;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const isSinglePoint = recentPoints.length === 1;
  const xAt = (idx: number) =>
    isSinglePoint
      ? padLeft + plotW / 2
      : padLeft + (idx / (recentPoints.length - 1)) * plotW;
  const yAt = (val: number) => padTop + (1 - (val - minVal) / range) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    Math.round(minVal + t * range)
  );

  const upperCoords = recentPoints.map(
    (p, i) => `${xAt(i)},${yAt(p.warehousePriceMax ?? p.warehousePriceAvg!)}`
  );
  const lowerCoordsRev = [...recentPoints].reverse().map((p, revIdx) => {
    const i = recentPoints.length - 1 - revIdx;
    return `${xAt(i)},${yAt(p.warehousePriceMin ?? p.warehousePriceAvg!)}`;
  });
  const bandPolygon = [...upperCoords, ...lowerCoordsRev].join(" ");

  const avgLine = recentPoints
    .map((p, i) => `${xAt(i)},${yAt(p.warehousePriceAvg!)}`)
    .join(" ");

  const farmLine = recentPoints
    .filter((p) => p.farmgatePriceAvg !== null)
    .map((p) => {
      const idx = recentPoints.indexOf(p);
      return `${xAt(idx)},${yAt(p.farmgatePriceAvg!)}`;
    })
    .join(" ");

  const labelStep = Math.max(1, Math.ceil(recentPoints.length / 8));

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-dark text-lg sm:text-xl">
            Biểu Đồ Diễn Biến Giá Thực Tế Qua Các Ngày ({regionLabel})
          </h3>
          <p className="text-xs sm:text-sm text-gray-500">
            {varietyLabel} • {gradeLabel} • Ghi nhận tối đa 30 bản tin gần nhất
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-primary">
            <span className="w-3.5 h-1 bg-primary rounded-full inline-block" />
            Giá TB tại Kho
          </span>
          <span className="inline-flex items-center gap-1.5 text-gray-600">
            <span className="w-3 h-3 rounded-sm bg-primary/15 border border-primary/30 inline-block" />
            Biên giá Kho (Thấp – Cao)
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-secondary inline-block" />
            Giá TB tại Vườn
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="Biểu đồ lịch sử giá sầu riêng qua các ngày"
        >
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

          {!isSinglePoint && (
            <>
              <polygon points={bandPolygon} fill="rgba(43, 74, 33, 0.12)" />
              {farmLine && (
                <polyline
                  fill="none"
                  stroke="#DEAA21"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  points={farmLine}
                />
              )}
              <polyline
                fill="none"
                stroke="#2B4A21"
                strokeWidth={3}
                points={avgLine}
              />
            </>
          )}

          {recentPoints.map((p, idx) => {
            const cx = xAt(idx);
            const cyAvg = yAt(p.warehousePriceAvg!);
            const cyMin = yAt(p.warehousePriceMin ?? p.warehousePriceAvg!);
            const cyMax = yAt(p.warehousePriceMax ?? p.warehousePriceAvg!);
            const showDateLabel =
              idx % labelStep === 0 || idx === recentPoints.length - 1;

            return (
              <g key={p.reportDate}>
                <line
                  x1={cx}
                  y1={cyMax}
                  x2={cx}
                  y2={cyMin}
                  stroke="#2B4A21"
                  strokeOpacity={0.35}
                  strokeWidth={isSinglePoint ? 4 : 2}
                />
                {isSinglePoint && (
                  <>
                    <text
                      x={cx + 14}
                      y={cyMax + 4}
                      className="fill-gray-600 text-[11px] font-semibold tabular-nums"
                    >
                      Cao nhất: {formatK(p.warehousePriceMax ?? p.warehousePriceAvg!)}
                    </text>
                    <text
                      x={cx + 14}
                      y={cyMin + 4}
                      className="fill-gray-600 text-[11px] font-semibold tabular-nums"
                    >
                      Thấp nhất: {formatK(p.warehousePriceMin ?? p.warehousePriceAvg!)}
                    </text>
                  </>
                )}

                {p.farmgatePriceAvg !== null && (
                  <circle
                    cx={cx}
                    cy={yAt(p.farmgatePriceAvg)}
                    r={4}
                    fill="#DEAA21"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}

                <circle
                  cx={cx}
                  cy={cyAvg}
                  r={isSinglePoint ? 6.5 : 5}
                  fill="#2B4A21"
                  stroke="#ffffff"
                  strokeWidth={2}
                />

                {showDateLabel && (
                  <>
                    <text
                      x={cx}
                      y={cyAvg - 10}
                      textAnchor="middle"
                      className="fill-dark text-[11px] font-extrabold tabular-nums"
                    >
                      {formatK(p.warehousePriceAvg!)}
                    </text>
                    <text
                      x={cx}
                      y={height - 16}
                      textAnchor="middle"
                      className="fill-dark text-[11px] font-bold tabular-nums"
                    >
                      {formatShortDate(p.reportDate)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {isSinglePoint && (
        <div className="rounded-xl bg-cream/65 border border-primary/15 px-4 py-3 text-xs text-gray-700">
          Hệ thống đang ở ngày ghi nhận đầu tiên (
          <strong>{recentPoints[0].reportDate.split("-").reverse().join("/")}</strong>
          ). Mỗi ngày khi cập nhật bản tin mới, đường biểu đồ diễn biến giá sẽ tự
          động nối tiếp qua các ngày để người xem dễ dàng theo dõi sóng giá.
        </div>
      )}
    </div>
  );
}

