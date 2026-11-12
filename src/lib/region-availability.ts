import type { RegionCode } from "@/db/constants";

export const ALL_REGIONS_ORDER: RegionCode[] = [
  "mien_tay",
  "mien_dong",
  "tay_nguyen",
];

export interface MinimalRegionalPriceCheck {
  region: RegionCode;
  isInSeason: boolean;
  seasonNote?: string;
  warehousePriceAvg: number | null;
  warehousePriceMin?: number | null;
  warehousePriceMax?: number | null;
}

export interface InactiveRegionInfo {
  region: RegionCode;
  reason: string;
}

export function partitionRegionsByAvailability(
  vnPrices: MinimalRegionalPriceCheck[]
): {
  activeRegions: RegionCode[];
  inactiveRegions: InactiveRegionInfo[];
} {
  const activeRegions: RegionCode[] = [];
  const inactiveRegions: InactiveRegionInfo[] = [];

  for (const reg of ALL_REGIONS_ORDER) {
    const rows = vnPrices.filter((p) => p.region === reg);
    const isActive = rows.some(
      (r) =>
        r.isInSeason &&
        r.warehousePriceAvg !== null &&
        (r.warehousePriceMin ?? r.warehousePriceAvg) !== null &&
        (r.warehousePriceMax ?? r.warehousePriceAvg) !== null
    );

    if (isActive) {
      activeRegions.push(reg);
    } else {
      const customNote = rows
        .map((r) => r.seasonNote?.trim())
        .find((n) => n && n.length > 0);
      inactiveRegions.push({
        region: reg,
        reason:
          customNote ??
          "Không thu thập được dữ liệu giao dịch vùng trồng tại thời điểm hiện tại",
      });
    }
  }

  return { activeRegions, inactiveRegions };
}

