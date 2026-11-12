interface PriceDeltaBadgeProps {
  currentAvg: number | null;
  changeVnd: number;
  showVndDiff?: boolean;
  size?: "sm" | "md";
}

export function PriceDeltaBadge({
  currentAvg,
  changeVnd,
  showVndDiff = false,
  size = "sm",
}: PriceDeltaBadgeProps) {
  const basePrice =
    currentAvg && currentAvg - changeVnd > 0
      ? currentAvg - changeVnd
      : currentAvg ?? 0;

  const pct =
    basePrice > 0 ? Math.abs((changeVnd / basePrice) * 100) : 0;
  const pctFormatted = pct.toFixed(1).replace(".", ",");

  const sizeClasses =
    size === "md"
      ? "text-xs sm:text-sm px-2.5 py-1 gap-1"
      : "text-xs px-2 py-0.5 gap-1";

  if (changeVnd > 0) {
    return (
      <span
        className={`inline-flex items-center font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap tabular-nums ${sizeClasses}`}
        title={`Tăng ${changeVnd.toLocaleString("vi-VN")} đ/kg so với hôm qua`}
      >
        <span aria-hidden="true" className="text-[10px] leading-none">
          ▲
        </span>
        <span>+{pctFormatted}%</span>
        {showVndDiff && (
          <span className="text-emerald-600/85 font-semibold">
            (+{(changeVnd / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",")}k)
          </span>
        )}
      </span>
    );
  }

  if (changeVnd < 0) {
    const absVnd = Math.abs(changeVnd);
    return (
      <span
        className={`inline-flex items-center font-bold rounded-full bg-red-50 text-red-600 border border-red-200 whitespace-nowrap tabular-nums ${sizeClasses}`}
        title={`Giảm ${absVnd.toLocaleString("vi-VN")} đ/kg so với hôm qua`}
      >
        <span aria-hidden="true" className="text-[10px] leading-none">
          ▼
        </span>
        <span>-{pctFormatted}%</span>
        {showVndDiff && (
          <span className="text-red-500/85 font-semibold">
            (-{(absVnd / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",")}k)
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full bg-gray-100 text-gray-500 border border-gray-200 whitespace-nowrap tabular-nums ${sizeClasses}`}
      title="Giá đi ngang so với hôm qua"
    >
      <span>0,0%</span>
    </span>
  );
}

