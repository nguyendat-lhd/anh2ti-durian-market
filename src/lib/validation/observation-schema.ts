import { z } from "zod";

/** Cách lấy con số: script parse trang, agent đọc báo, hoặc agent đọc HTML thô khi parser hỏng. */
export const OBSERVATION_METHODS = ["script", "agent", "agent_fallback"] as const;
export const OBSERVATION_STATUSES = ["pending", "used", "rejected"] as const;
export const PRICE_BASES = ["warehouse", "farmgate"] as const;

export type ObservationMethod = (typeof OBSERVATION_METHODS)[number];
export type ObservationStatus = (typeof OBSERVATION_STATUSES)[number];
export type PriceBasis = (typeof PRICE_BASES)[number];

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

const nonBlank = z.string().refine((s) => s.trim().length > 0, "không được rỗng");

const httpUrl = z
  .string()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "URL phải là http(s)");

/** Một con số giá từ một nguồn, kèm câu gốc. Hàm thuần, không I/O. */
export const PriceObservationInputSchema = z
  .object({
    reportDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "reportDate phải dạng YYYY-MM-DD")
      .refine(isRealDate, "reportDate không phải ngày có thật"),
    source: nonBlank,
    region: z.enum(["mien_tay", "mien_dong", "tay_nguyen"]),
    province: z
      .string()
      .nullable()
      .optional()
      .transform((p) => p?.trim() || null),
    variety: z.enum(["monthong", "ri6"]),
    grade: z.enum(["A", "B", "C_kem"]),
    priceBasis: z.enum(PRICE_BASES),
    priceMinVnd: z.number().int().positive(),
    priceMaxVnd: z.number().int().positive(),
    quoteText: nonBlank,
    sourceUrl: httpUrl,
    method: z.enum(OBSERVATION_METHODS),
  })
  .refine((o) => o.priceMaxVnd >= o.priceMinVnd, {
    message: "priceMaxVnd phải ≥ priceMinVnd",
    path: ["priceMaxVnd"],
  });

/** Dữ liệu đưa vào (province có thể bỏ trống). */
export type PriceObservationInput = z.input<typeof PriceObservationInputSchema>;
/** Dữ liệu sau khi parse (province luôn là string | null). */
export type ParsedPriceObservation = z.output<typeof PriceObservationInputSchema>;

/** 95000 → "95.000" (dấu chấm hàng nghìn, cách viết trên báo Việt). */
export function formatVnd(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Kiểm giá min và max có xuất hiện trong câu gốc dưới dạng "95.000".
 * Chuẩn hoá đầy đủ (NFC, "85 nghìn") thuộc spec 003.
 */
export function assertPriceInQuote(
  obs: Pick<PriceObservationInput, "quoteText" | "priceMinVnd" | "priceMaxVnd">
): { ok: true } | { ok: false; reason: string } {
  for (const price of [obs.priceMinVnd, obs.priceMaxVnd]) {
    const formatted = formatVnd(price);
    // Có ranh giới số: "5.000" không được khớp bên trong "95.000" hay "5.0001".
    const standalone = new RegExp(`(?<![\\d.])${formatted.replace(/\./g, "\\.")}(?![\\d]|\\.\\d)`);
    if (!standalone.test(obs.quoteText)) {
      return { ok: false, reason: `giá ${formatted} không có trong câu gốc` };
    }
  }
  return { ok: true };
}
