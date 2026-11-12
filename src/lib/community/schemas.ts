import { z } from "zod";

export const FEEDBACK_RATINGS = [
  "accurate",
  "slight_diff",
  "inaccurate",
] as const;
export type FeedbackRating = (typeof FEEDBACK_RATINGS)[number];

export const COMMUNITY_REGIONS = [
  "mien_tay",
  "mien_dong",
  "tay_nguyen",
] as const;
export type CommunityRegion = (typeof COMMUNITY_REGIONS)[number];

export const COMMUNITY_ROLES = ["farmer", "trader", "buyer"] as const;
export type CommunityRole = (typeof COMMUNITY_ROLES)[number];

export const SUBSCRIPTION_CHANNELS = ["zalo", "email"] as const;
export type SubscriptionChannel = (typeof SUBSCRIPTION_CHANNELS)[number];

export const FEEDBACK_TAG_META = {
  actual_higher: {
    label: "Giá thực tế cao hơn",
    group: "diff",
  },
  actual_lower: {
    label: "Giá thực tế thấp hơn",
    group: "diff",
  },
  orchard_ratio_off: {
    label: "Khung giá vườn (8/2, 7/3) lệch",
    group: "diff",
  },
  forecast_off: {
    label: "Dự báo 3–7 ngày chưa sát",
    group: "diff",
  },
  missing_locality: {
    label: "Thiếu huyện / vùng của tôi",
    group: "diff",
  },
  warehouse_accurate: {
    label: "Giá vựa sát thực tế",
    group: "positive",
  },
  orchard_helpful: {
    label: "Khung giá vườn 8/2 dễ nhẩm",
    group: "positive",
  },
  forecast_helpful: {
    label: "Dự báo 3–7 ngày dễ tham khảo",
    group: "positive",
  },
  weather_accurate: {
    label: "Thời tiết vùng trồng đúng",
    group: "positive",
  },
} as const;

export type FeedbackTagCode = keyof typeof FEEDBACK_TAG_META;
export const FEEDBACK_TAG_CODES = Object.keys(
  FEEDBACK_TAG_META
) as FeedbackTagCode[];

export const COMMUNITY_ROLE_LABELS: Record<CommunityRole, string> = {
  farmer: "Nhà vườn",
  trader: "Vựa / Thương lái",
  buyer: "Người mua / Tham khảo",
};

export const FEEDBACK_RATING_LABELS: Record<FeedbackRating, string> = {
  accurate: "Sát thực tế",
  slight_diff: "Lệch nhẹ (2–5k)",
  inaccurate: "Chưa sát thực tế",
};

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Chuẩn hoá số điện thoại Zalo Việt Nam về dạng 10 số bắt đầu bằng 0 (VD: 0912345678).
 */
export function normalizeVnZaloPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s.\-()]/g, "");
  let normalized = cleaned;
  if (normalized.startsWith("+84")) {
    normalized = "0" + normalized.slice(3);
  } else if (normalized.startsWith("84") && normalized.length === 11) {
    normalized = "0" + normalized.slice(2);
  }
  if (/^0(3|5|7|8|9)\d{8}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

const emailValidator = z.string().email();

/**
 * Chuẩn hoá địa chỉ Email về chữ thường.
 */
export function normalizeEmail(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  const parsed = emailValidator.safeParse(cleaned);
  return parsed.success ? parsed.data : null;
}

/**
 * Tự động nhận diện kênh liên hệ khi người dùng gõ/dán nhầm tab (VD: dán email vào ô Zalo).
 */
export function detectContactChannel(
  raw: string,
  fallback: SubscriptionChannel
): SubscriptionChannel {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.includes("@")) return "email";
  const stripped = trimmed.replace(/[\s.\-()]/g, "");
  if (/^(\+?84|0)(3|5|7|8|9)\d{3,9}$/.test(stripped)) {
    return "zalo";
  }
  return fallback;
}

export const CreateFeedbackSchema = z.object({
  reportDate: z.string().regex(isoDateRegex, "Ngày bản tin không hợp lệ"),
  rating: z.enum(FEEDBACK_RATINGS),
  region: z.enum(COMMUNITY_REGIONS).nullable().optional(),
  userRole: z.enum(COMMUNITY_ROLES).nullable().optional(),
  tags: z
    .array(z.string().max(40))
    .max(9)
    .optional()
    .default([]),
  note: z.string().trim().max(280).optional().default(""),
  hp: z.string().optional().default(""),
});

export const UpdateFeedbackSchema = z.object({
  id: z.string().uuid("Mã đánh giá không hợp lệ"),
  reportDate: z.string().regex(isoDateRegex, "Ngày bản tin không hợp lệ"),
  updateToken: z.string().min(16),
  rating: z.enum(FEEDBACK_RATINGS).optional(),
  region: z.enum(COMMUNITY_REGIONS).nullable().optional(),
  userRole: z.enum(COMMUNITY_ROLES).nullable().optional(),
  tags: z.array(z.string().max(40)).max(9).optional(),
  note: z.string().trim().max(280).optional(),
  hp: z.string().optional().default(""),
});

export const CreateSubscriptionSchema = z.object({
  channel: z.enum(SUBSCRIPTION_CHANNELS),
  contact: z.string().trim().min(3, "Vui lòng nhập thông tin nhận tin").max(160),
  regions: z.array(z.enum(COMMUNITY_REGIONS)).max(3).optional().default([]),
  userRole: z.enum(COMMUNITY_ROLES).nullable().optional(),
  sourceDate: z.string().max(16).optional().default(""),
  hp: z.string().optional().default(""),
});

export const UnsubscribeSchema = z.object({
  id: z.string().min(12).max(64),
  channel: z.enum(SUBSCRIPTION_CHANNELS),
  unsubscribeToken: z.string().min(16),
});

export interface ReportFeedbackRecord {
  id: string;
  reportDate: string;
  rating: FeedbackRating;
  region: CommunityRegion | null;
  userRole: CommunityRole | null;
  tags: FeedbackTagCode[];
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface AlertSubscriptionRecord {
  id: string;
  channel: SubscriptionChannel;
  contactValue: string;
  regions: CommunityRegion[];
  userRole: CommunityRole | null;
  sourceDate: string;
  status: "active" | "unsubscribed";
  createdAt: string;
  updatedAt: string;
}

export function sanitizeFeedbackTags(rawTags: string[]): FeedbackTagCode[] {
  const validSet = new Set<string>(FEEDBACK_TAG_CODES);
  const unique = new Set<FeedbackTagCode>();
  for (const t of rawTags) {
    if (validSet.has(t)) {
      unique.add(t as FeedbackTagCode);
    }
  }
  return Array.from(unique);
}

