import { describe, expect, it } from "vitest";
import {
  CreateFeedbackSchema,
  CreateSubscriptionSchema,
  detectContactChannel,
  normalizeEmail,
  normalizeVnZaloPhone,
  sanitizeFeedbackTags,
} from "../schemas";
import {
  buildSubscriptionId,
  signCommunityToken,
  verifyCommunityToken,
} from "../storage";
import {
  createAdminSessionCookieValue,
  verifyAdminSessionCookieValue,
} from "../admin-auth";

describe("Community feedback & subscription validation", () => {
  it("normalizes Vietnamese Zalo phone numbers accurately", () => {
    expect(normalizeVnZaloPhone("0912 345 678")).toBe("0912345678");
    expect(normalizeVnZaloPhone("+84 987-654-321")).toBe("0987654321");
    expect(normalizeVnZaloPhone("84365112233")).toBe("0365112233");
    expect(normalizeVnZaloPhone("0123456789")).toBeNull();
    expect(normalizeVnZaloPhone("0912345")).toBeNull();
  });

  it("normalizes emails and rejects malformed addresses", () => {
    expect(normalizeEmail("  NhaVuon.CaiLay@Gmail.com ")).toBe(
      "nhavuon.cailay@gmail.com"
    );
    expect(normalizeEmail("not-an-email")).toBeNull();
  });

  it("auto-detects contact channel when user pastes into the other tab", () => {
    expect(detectContactChannel("baocao@anh2ti.vn", "zalo")).toBe("email");
    expect(detectContactChannel("0909 123 456", "email")).toBe("zalo");
    expect(detectContactChannel("+84909123456", "email")).toBe("zalo");
    expect(detectContactChannel("", "zalo")).toBe("zalo");
  });

  it("filters unknown feedback tags and deduplicates valid ones", () => {
    const cleaned = sanitizeFeedbackTags([
      "actual_higher",
      "unknown_tag",
      "actual_higher",
      "orchard_ratio_off",
    ]);
    expect(cleaned).toEqual(["actual_higher", "orchard_ratio_off"]);
  });

  it("validates feedback and subscription schemas cleanly", () => {
    const fb = CreateFeedbackSchema.safeParse({
      reportDate: "2026-11-12",
      rating: "slight_diff",
      region: "mien_tay",
      tags: ["actual_higher"],
      note: "Cai Lậy Thái A tại vườn 108k",
    });
    expect(fb.success).toBe(true);

    const sub = CreateSubscriptionSchema.safeParse({
      channel: "zalo",
      contact: "0912 345 678",
      regions: ["mien_tay", "tay_nguyen"],
      userRole: "farmer",
    });
    expect(sub.success).toBe(true);
  });

  it("signs and verifies HMAC update/unsubscribe tokens securely", () => {
    const subject = "2026-11-12:550e8400-e29b-41d4-a716-446655440000";
    const token = signCommunityToken("feedback", subject);
    expect(verifyCommunityToken("feedback", subject, token)).toBe(true);
    expect(verifyCommunityToken("feedback", subject, "wrong-token")).toBe(
      false
    );
    expect(verifyCommunityToken("subscription", subject, token)).toBe(false);
  });

  it("builds deterministic subscription IDs per channel and normalized contact", () => {
    const id1 = buildSubscriptionId("zalo", "0912345678");
    const id2 = buildSubscriptionId("zalo", "0912345678");
    const idEmail = buildSubscriptionId("email", "0912345678");
    expect(id1).toBe(id2);
    expect(id1).not.toBe(idEmail);
    expect(id1).toHaveLength(24);
  });

  it("signs and validates 30-day admin session cookies", () => {
    const cookieVal = createAdminSessionCookieValue();
    expect(verifyAdminSessionCookieValue(cookieVal)).toBe(true);
    expect(verifyAdminSessionCookieValue("tampered.value")).toBe(false);
    expect(verifyAdminSessionCookieValue(null)).toBe(false);
  });
});

