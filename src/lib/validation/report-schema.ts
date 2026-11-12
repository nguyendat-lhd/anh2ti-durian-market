import { z } from "zod";

export const ChinaQuoteInputSchema = z.object({
  marketCode: z.enum(["jiangnan_gz", "jiaxing_zj", "xinfadi_bj"]),
  marketName: z.string().min(2),
  originCountry: z.enum(["VN", "TH", "MY"]),
  variety: z.enum(["monthong", "ri6", "musang_king"]),
  grade: z.enum(["A", "B", "mixed"]),
  rawQuoteText: z.string().min(2),
  priceCnyPerKgMin: z.number().positive(),
  priceCnyPerKgAvg: z.number().positive(),
  priceCnyPerKgMax: z.number().positive(),
  change3dCnyPerKg: z.number(),
  qualityAndMovementNote: z.string().default(""),
});

export const RegionalPriceInputSchema = z.object({
  region: z.enum(["mien_tay", "mien_dong", "tay_nguyen"]),
  variety: z.enum(["monthong", "ri6"]),
  grade: z.enum(["A", "B", "C_kem"]),
  isInSeason: z.boolean(),
  seasonNote: z.string().default(""),
  warehousePriceMin: z.number().int().positive().nullable(),
  warehousePriceAvg: z.number().int().positive().nullable(),
  warehousePriceMax: z.number().int().positive().nullable(),
  farmgatePriceMin: z.number().int().positive().nullable(),
  farmgatePriceAvg: z.number().int().positive().nullable(),
  farmgatePriceMax: z.number().int().positive().nullable(),
  changeVsPrevVnd: z.number().int().default(0),
  verifiedSourceCount: z.number().int().min(1).default(3),
});

export const LocalSupplyInputSchema = z.object({
  region: z.enum(["mien_tay", "mien_dong", "tay_nguyen"]),
  districtCode: z.string().nullable().default(null),
  variety: z.enum(["monthong", "ri6"]).nullable().default(null),
  harvestStage: z.enum([
    "off_season",
    "early_harvest",
    "peak_harvest",
    "tail_harvest",
  ]),
  supplyCondition: z.enum(["scarce", "tight", "normal", "abundant", "glut"]),
  estimatedOutputNote: z.string().nullable().default(null),
  harvestedPct: z.number().min(0).max(100).nullable().default(null),
  notes: z.string().default(""),
});

export const CitationInputSchema = z.object({
  sourceName: z.string().min(2),
  country: z.enum(["CN", "VN", "TH", "GLOBAL"]),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  category: z.enum([
    "china_wholesale",
    "border_gacc",
    "competitor_th",
    "vn_warehouse",
    "local_supply",
    "weather_fx",
  ]),
  url: z.string().url(),
  publishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rawSnippet: z.string().min(5),
  summaryVi: z.string().min(5),
});

export const DailyIntelPayloadSchema = z.object({
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  cnyVndRateOverride: z.number().positive().optional(),
  borderStatusScore: z.number().min(-2).max(1),
  borderStatusLabel: z.string().min(2),
  borderSummary: z.string().min(10),
  chinaArrivalScore: z.number().min(-2).max(1),
  chinaArrivalSummary: z.string().min(10),
  thaiCompetitionScore: z.number().min(-2).max(1),
  thaiCompetitionSummary: z.string().min(10),
  marketHeadline: z.string().min(10),
  executiveSummary: z.string().min(20),
  chinaPrices: z.array(ChinaQuoteInputSchema).min(2),
  vnRegionalPrices: z.array(RegionalPriceInputSchema).min(6),
  /** Tham số Optional: Dự báo sản lượng cung ứng của từng địa phương */
  localSupplyOutlooks: z.array(LocalSupplyInputSchema).optional().default([]),
  citations: z.array(CitationInputSchema).min(4),
});

export type DailyIntelPayload = z.infer<typeof DailyIntelPayloadSchema>;

