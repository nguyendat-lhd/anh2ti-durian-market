"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  BellAlertIcon,
  ChatBubbleBottomCenterTextIcon,
} from "@heroicons/react/20/solid";
import { REGION_META, type RegionCode } from "@/db/constants";
import { trackGaEvent } from "@/lib/analytics";
import {
  COMMUNITY_REGIONS,
  COMMUNITY_ROLES,
  COMMUNITY_ROLE_LABELS,
  FEEDBACK_TAG_META,
  type CommunityRegion,
  type CommunityRole,
  type FeedbackRating,
  type FeedbackTagCode,
  type SubscriptionChannel,
  detectContactChannel,
} from "@/lib/community/schemas";

interface CommunityEngagementSectionProps {
  reportDate: string;
}

interface StoredFeedbackSession {
  id: string;
  reportDate: string;
  updateToken: string;
  rating: FeedbackRating;
  region: CommunityRegion | null;
  userRole: CommunityRole | null;
  tags: FeedbackTagCode[];
  note: string;
}

interface StoredSubscriptionSession {
  id: string;
  channel: SubscriptionChannel;
  contactValue: string;
  regions: CommunityRegion[];
  unsubscribeToken: string;
}

const RATING_OPTIONS: {
  value: FeedbackRating;
  title: string;
  subtitle: string;
  activeClass: string;
  dotClass: string;
}[] = [
  {
    value: "accurate",
    title: "Sát thực tế",
    subtitle: "Khớp giá chung",
    activeClass:
      "border-emerald-600 bg-emerald-50/90 text-emerald-950 ring-2 ring-emerald-500/25",
    dotClass: "bg-emerald-600",
  },
  {
    value: "slight_diff",
    title: "Lệch nhẹ",
    subtitle: "Chênh ~2–5k/kg",
    activeClass:
      "border-amber-500 bg-amber-50/90 text-amber-950 ring-2 ring-amber-500/25",
    dotClass: "bg-amber-500",
  },
  {
    value: "inaccurate",
    title: "Chưa sát",
    subtitle: "Lệch nhiều / thiếu vùng",
    activeClass:
      "border-rose-600 bg-rose-50/90 text-rose-950 ring-2 ring-rose-500/25",
    dotClass: "bg-rose-600",
  },
];

const DIFF_TAGS: FeedbackTagCode[] = [
  "actual_higher",
  "actual_lower",
  "orchard_ratio_off",
  "forecast_off",
  "missing_locality",
];

const POSITIVE_TAGS: FeedbackTagCode[] = [
  "warehouse_accurate",
  "orchard_helpful",
  "forecast_helpful",
  "weather_accurate",
];

function formatDateVi(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function maskContact(channel: SubscriptionChannel, value: string): string {
  if (channel === "zalo" && value.length >= 9) {
    return `${value.slice(0, 4)} ••• ${value.slice(-3)}`;
  }
  const atIdx = value.indexOf("@");
  if (atIdx > 2) {
    return `${value.slice(0, 2)}•••${value.slice(atIdx)}`;
  }
  return value;
}

export function CommunityEngagementSection({
  reportDate,
}: CommunityEngagementSectionProps) {
  const feedbackStorageKey = `anh2ti_feedback_${reportDate}`;
  const subStorageKey = "anh2ti_alert_subscription_v1";

  // --- State cho Đánh giá bản tin (Feedback) ---
  const [fbSession, setFbSession] = useState<StoredFeedbackSession | null>(
    null
  );
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [fbRegion, setFbRegion] = useState<CommunityRegion | null>(null);
  const [fbRole, setFbRole] = useState<CommunityRole | null>(null);
  const [fbTags, setFbTags] = useState<FeedbackTagCode[]>([]);
  const [fbNote, setFbNote] = useState("");
  const [fbSyncState, setFbSyncState] = useState<
    "idle" | "saving" | "saved" | "note_saved" | "error"
  >("idle");
  const [fbError, setFbError] = useState("");
  const [fbCollapsedDone, setFbCollapsedDone] = useState(false);
  const [fbHoneypot, setFbHoneypot] = useState("");

  const patchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- State cho Đăng ký nhận tin (Zalo / Email) ---
  const [subSession, setSubSession] =
    useState<StoredSubscriptionSession | null>(null);
  const [isEditingSub, setIsEditingSub] = useState(false);
  const [channel, setChannel] = useState<SubscriptionChannel>("zalo");
  const [contact, setContact] = useState("");
  const [subRegions, setSubRegions] = useState<CommunityRegion[]>([]);
  const [subRole, setSubRole] = useState<CommunityRole | null>(null);
  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState("");
  const [subJustSaved, setSubJustSaved] = useState(false);
  const [subHoneypot, setSubHoneypot] = useState("");

  // Khôi phục trạng thái trên trình duyệt để không bắt bà con bấm lại
  useEffect(() => {
    try {
      const rawFb = localStorage.getItem(feedbackStorageKey);
      if (rawFb) {
        const parsed = JSON.parse(rawFb) as StoredFeedbackSession;
        if (parsed && parsed.reportDate === reportDate && parsed.id) {
          setFbSession(parsed);
          setRating(parsed.rating);
          setFbRegion(parsed.region ?? null);
          setFbRole(parsed.userRole ?? null);
          setFbTags(parsed.tags ?? []);
          setFbNote(parsed.note ?? "");
          setFbSyncState("saved");
        }
      } else {
        setFbSession(null);
        setRating(null);
        setFbRegion(null);
        setFbRole(null);
        setFbTags([]);
        setFbNote("");
        setFbSyncState("idle");
        setFbCollapsedDone(false);
      }

      const rawSub = localStorage.getItem(subStorageKey);
      if (rawSub) {
        const parsedSub = JSON.parse(rawSub) as StoredSubscriptionSession;
        if (parsedSub && parsedSub.id && parsedSub.contactValue) {
          setSubSession(parsedSub);
          setChannel(parsedSub.channel);
          setSubRegions(parsedSub.regions ?? []);
        }
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage ở chế độ ẩn danh nghiêm ngặt
    }
  }, [feedbackStorageKey, reportDate]);

  useEffect(() => {
    return () => {
      if (patchTimerRef.current) clearTimeout(patchTimerRef.current);
    };
  }, []);

  const persistFbSessionLocal = useCallback(
    (next: StoredFeedbackSession) => {
      setFbSession(next);
      try {
        localStorage.setItem(feedbackStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [feedbackStorageKey]
  );

  const sendPatchFeedback = useCallback(
    async (
      session: StoredFeedbackSession,
      overrides: Partial<
        Pick<
          StoredFeedbackSession,
          "rating" | "region" | "userRole" | "tags" | "note"
        >
      >,
      isNoteSubmit = false
    ) => {
      const merged: StoredFeedbackSession = {
        ...session,
        ...overrides,
      };
      persistFbSessionLocal(merged);
      setFbSyncState("saving");
      setFbError("");

      try {
        const res = await fetch("/api/feedback", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: merged.id,
            reportDate: merged.reportDate,
            updateToken: merged.updateToken,
            rating: merged.rating,
            region: merged.region,
            userRole: merged.userRole,
            tags: merged.tags,
            note: merged.note,
            hp: fbHoneypot,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Chưa lưu được cập nhật.");
        }
        setFbSyncState(isNoteSubmit ? "note_saved" : "saved");
        if (isNoteSubmit) {
          setFbCollapsedDone(true);
        }
      } catch (err) {
        setFbSyncState("error");
        setFbError(
          err instanceof Error ? err.message : "Lỗi kết nối khi lưu đánh giá."
        );
      }
    },
    [fbHoneypot, persistFbSessionLocal]
  );

  const scheduleAutoPatch = useCallback(
    (
      overrides: Partial<
        Pick<
          StoredFeedbackSession,
          "rating" | "region" | "userRole" | "tags" | "note"
        >
      >
    ) => {
      if (!fbSession) return;
      if (patchTimerRef.current) clearTimeout(patchTimerRef.current);
      patchTimerRef.current = setTimeout(() => {
        void sendPatchFeedback(fbSession, overrides, false);
      }, 380);
    },
    [fbSession, sendPatchFeedback]
  );

  // Bước 1: Chạm 1 lần lưu ngay lập tức!
  const handleSelectRating = async (nextRating: FeedbackRating) => {
    setRating(nextRating);
    setFbCollapsedDone(false);
    setFbError("");

    // Lọc bỏ tag không còn thuộc nhóm tương ứng nếu đổi ý từ Sát -> Chưa sát
    const allowedPool =
      nextRating === "accurate" ? POSITIVE_TAGS : DIFF_TAGS;
    const filteredTags = fbTags.filter((t) => allowedPool.includes(t));
    if (filteredTags.length !== fbTags.length) {
      setFbTags(filteredTags);
    }

    if (fbSession) {
      await sendPatchFeedback(
        fbSession,
        { rating: nextRating, tags: filteredTags },
        false
      );
      return;
    }

    setFbSyncState("saving");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportDate,
          rating: nextRating,
          region: fbRegion,
          userRole: fbRole,
          tags: filteredTags,
          note: fbNote,
          hp: fbHoneypot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể ghi nhận đánh giá.");
      }

      const newSession: StoredFeedbackSession = {
        id: data.id,
        reportDate,
        updateToken: data.updateToken,
        rating: nextRating,
        region: fbRegion,
        userRole: fbRole,
        tags: filteredTags,
        note: fbNote,
      };
      persistFbSessionLocal(newSession);
      setFbSyncState("saved");
      trackGaEvent("rate_report", {
        report_date: reportDate,
        rating: nextRating,
      });
    } catch (err) {
      setFbSyncState("error");
      setFbError(
        err instanceof Error ? err.message : "Không thể gửi đánh giá lúc này."
      );
    }
  };

  const handleToggleFbRegion = (reg: CommunityRegion) => {
    const next = fbRegion === reg ? null : reg;
    setFbRegion(next);
    scheduleAutoPatch({ region: next });
  };

  const handleToggleFbRole = (role: CommunityRole) => {
    const next = fbRole === role ? null : role;
    setFbRole(next);
    scheduleAutoPatch({ userRole: next });
  };

  const handleToggleFbTag = (tag: FeedbackTagCode) => {
    const next = fbTags.includes(tag)
      ? fbTags.filter((t) => t !== tag)
      : [...fbTags, tag];
    setFbTags(next);
    scheduleAutoPatch({ tags: next });
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbSession) return;
    if (patchTimerRef.current) clearTimeout(patchTimerRef.current);
    await sendPatchFeedback(fbSession, { note: fbNote }, true);
  };

  // --- Handlers cho Đăng ký nhận tin sáng ---
  const handleContactChange = (val: string) => {
    setContact(val);
    setSubError("");
    const detected = detectContactChannel(val, channel);
    if (detected !== channel) {
      setChannel(detected);
    }
  };

  const toggleSubRegion = (reg: CommunityRegion) => {
    setSubRegions((prev) =>
      prev.includes(reg) ? prev.filter((r) => r !== reg) : [...prev, reg]
    );
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setSubError(
        channel === "zalo"
          ? "Vui lòng nhập số điện thoại Zalo của bạn."
          : "Vui lòng nhập địa chỉ Email nhận tin."
      );
      return;
    }

    setSubLoading(true);
    setSubError("");

    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          contact,
          regions: subRegions,
          userRole: subRole,
          sourceDate: reportDate,
          hp: subHoneypot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Đăng ký chưa thành công.");
      }

      const savedSub: StoredSubscriptionSession = {
        id: data.id,
        channel: data.channel,
        contactValue: data.contactValue,
        regions: data.regions ?? [],
        unsubscribeToken: data.unsubscribeToken,
      };
      setSubSession(savedSub);
      setIsEditingSub(false);
      setSubJustSaved(true);
      setContact("");
      trackGaEvent("subscribe_alert", {
        channel: savedSub.channel,
        region_count: savedSub.regions.length,
      });
      try {
        localStorage.setItem(subStorageKey, JSON.stringify(savedSub));
      } catch {
        // Ignore storage error
      }
    } catch (err) {
      setSubError(
        err instanceof Error
          ? err.message
          : "Không thể đăng ký lúc này, vui lòng thử lại."
      );
    } finally {
      setSubLoading(false);
    }
  };

  const handleUnsubscribe = async () => {
    if (!subSession) return;
    setSubLoading(true);
    setSubError("");
    try {
      await fetch("/api/subscriptions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: subSession.id,
          channel: subSession.channel,
          unsubscribeToken: subSession.unsubscribeToken,
        }),
      });
      setSubSession(null);
      setIsEditingSub(false);
      setSubJustSaved(false);
      try {
        localStorage.removeItem(subStorageKey);
      } catch {
        // Ignore
      }
    } catch {
      setSubError("Chưa thể huỷ đăng ký lúc này.");
    } finally {
      setSubLoading(false);
    }
  };

  const activeTagOptions = rating === "accurate" ? POSITIVE_TAGS : DIFF_TAGS;

  return (
    <section
      aria-label="Đánh giá bản tin và đăng ký nhận giá sầu riêng mỗi sáng"
      className="bg-white border-t border-gray-200/90 py-12 sm:py-14 px-4 sm:px-6"
    >
      <div className="container mx-auto max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ===============================================================
              CỘT TRÁI (#gop-y): ĐÁNH GIÁ CHẤT LƯỢNG BẢN TIN (1 CHẠM LƯU NGAY)
             =============================================================== */}
          <div
            id="gop-y"
            className="lg:col-span-6 rounded-2xl border border-gray-200 bg-[#fafbf6] p-5 sm:p-6 shadow-2xs scroll-mt-44 lg:scroll-mt-20"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary bg-white px-2.5 py-1 rounded-full border border-primary/20 mb-2">
                  <ChatBubbleBottomCenterTextIcon className="w-3.5 h-3.5 text-primary" />
                  Phản hồi thực địa · 1 chạm
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-dark">
                  Bản tin ngày {formatDateVi(reportDate)} có sát giá chỗ bạn?
                </h2>
              </div>

              {fbSyncState === "saving" && (
                <span className="text-[11px] font-semibold text-gray-500 whitespace-nowrap mt-1">
                  Đang lưu...
                </span>
              )}
              {(fbSyncState === "saved" || fbSyncState === "note_saved") && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  Đã ghi nhận
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-gray-600 mb-4 leading-relaxed">
              Chạm 1 nút bên dưới là hệ thống lưu ngay — giúp Anh 2 Tí hiệu chỉnh
              mặt bằng giá các ngày tới sát thực tế từng vùng hơn.
            </p>

            {/* BƯỚC 1: 3 NÚT CHẤM NHANH (LƯU NGAY KHI BẤM) */}
            <div className="grid grid-cols-3 gap-2.5">
              {RATING_OPTIONS.map((opt) => {
                const isSelected = rating === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => void handleSelectRating(opt.value)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer min-h-16 flex flex-col justify-between ${
                      isSelected
                        ? opt.activeClass
                        : "border-gray-200 bg-white hover:border-primary/40 hover:bg-white text-dark"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`}
                      />
                      <span className="font-bold text-xs sm:text-sm leading-tight">
                        {opt.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-gray-500 mt-1 leading-snug">
                      {opt.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Honeypot ẩn chống spam */}
            <input
              type="text"
              name="company_website"
              value={fbHoneypot}
              onChange={(e) => setFbHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {fbError && (
              <p className="mt-2.5 text-xs font-semibold text-rose-600">
                {fbError}
              </p>
            )}

            {/* BƯỚC 2 (KHÔNG BẮT BUỘC): TỰ MỞ GỌN GÀNG SAU KHI CHẠM, TỰ LƯU MỖI KHI CHỌN CHIP */}
            {rating && !fbCollapsedDone && (
              <div className="mt-4 pt-4 border-t border-gray-200/80 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-dark">
                    Bổ sung nhanh để chỉnh chuẩn hơn{" "}
                    <span className="font-normal text-gray-500">
                      (tuỳ chọn · tự động lưu)
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFbCollapsedDone(true)}
                    className="text-[11px] font-semibold text-gray-500 hover:text-dark cursor-pointer"
                  >
                    Thu gọn
                  </button>
                </div>

                {/* Chọn nhanh Khu vực + Vai trò trên cùng cụm gọn */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-gray-500 mr-1">
                    Vùng:
                  </span>
                  {COMMUNITY_REGIONS.map((reg) => {
                    const active = fbRegion === reg;
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => handleToggleFbRegion(reg)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? "bg-primary text-white border-primary"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        {REGION_META[reg as RegionCode].shortName}
                      </button>
                    );
                  })}

                  <span className="text-[11px] font-semibold text-gray-400 mx-1">
                    •
                  </span>

                  {COMMUNITY_ROLES.map((r) => {
                    const active = fbRole === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleToggleFbRole(r)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? "bg-dark text-white border-dark"
                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        {COMMUNITY_ROLE_LABELS[r]}
                      </button>
                    );
                  })}
                </div>

                {/* Chip chi tiết ngữ cảnh */}
                <div className="flex flex-wrap gap-1.5">
                  {activeTagOptions.map((tagCode) => {
                    const isPicked = fbTags.includes(tagCode);
                    return (
                      <button
                        key={tagCode}
                        type="button"
                        onClick={() => handleToggleFbTag(tagCode)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          isPicked
                            ? "bg-secondary/25 border-secondary text-dark font-bold"
                            : "bg-white border-gray-200 text-gray-700 hover:border-gray-300"
                        }`}
                      >
                        {isPicked ? "✓ " : "+ "}
                        {FEEDBACK_TAG_META[tagCode].label}
                      </button>
                    );
                  })}
                </div>

                {/* Ô ghi nhanh 1 dòng giá thực tế tại địa phương */}
                <form
                  onSubmit={(e) => void handleNoteSubmit(e)}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    maxLength={280}
                    value={fbNote}
                    onChange={(e) => setFbNote(e.target.value)}
                    placeholder="Ghi nhanh giá chỗ bạn nếu tiện (VD: Cai Lậy Ri6 xô 68k)..."
                    className="flex-1 min-h-10 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-dark placeholder:text-gray-400 focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!fbSession || fbSyncState === "saving"}
                    className="min-h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-bold transition whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    Lưu ghi chú
                  </button>
                </form>
              </div>
            )}

            {rating && fbCollapsedDone && (
              <div className="mt-3 pt-3 border-t border-gray-200/70 flex items-center justify-between text-xs text-gray-600">
                <span>
                  Cảm ơn bạn đã góp phần làm chuẩn bảng giá ngày{" "}
                  <strong>{formatDateVi(reportDate)}</strong>!
                </span>
                <button
                  type="button"
                  onClick={() => setFbCollapsedDone(false)}
                  className="font-bold text-primary hover:underline cursor-pointer whitespace-nowrap ml-2"
                >
                  Bổ sung thêm
                </button>
              </div>
            )}
          </div>

          {/* ===============================================================
              CỘT PHẢI (#nhan-tin): ĐĂNG KÝ NHẬN BẢN TIN QUA ZALO / EMAIL
             =============================================================== */}
          <div
            id="nhan-tin"
            className="lg:col-span-6 rounded-2xl border border-primary/20 bg-gradient-to-br from-[#2b4a21] to-[#1f3718] text-white p-5 sm:p-6 shadow-sm scroll-mt-44 lg:scroll-mt-20"
          >
            <div className="mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-secondary bg-white/10 px-2.5 py-1 rounded-full border border-white/15 mb-2">
                <BellAlertIcon className="w-3.5 h-3.5 text-secondary" />
                Điểm tin 6h30 sáng · Miễn phí
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Nhận Bảng Giá & Dự Báo Sớm Qua Zalo / Email
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-white/80 mb-4 leading-relaxed">
              Mỗi sáng gửi gọn 1 bản tóm tắt giá thu mua tại kho, khung giá tham
              khảo tại vườn và xu hướng 3–7 ngày — không cần vào web tìm lại.
            </p>

            {subSession && !isEditingSub ? (
              <div className="rounded-xl bg-white/10 border border-white/20 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircleIcon className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <div className="font-bold text-white">
                      {subJustSaved
                        ? "Đăng ký nhận bản tin thành công!"
                        : "Bạn đang nhận bản tin mỗi sáng"}
                    </div>
                    <div className="text-xs text-white/80 mt-1">
                      Kênh nhận:{" "}
                      <strong className="text-secondary">
                        {subSession.channel === "zalo"
                          ? "Zalo"
                          : "Email"}{" "}
                        ({maskContact(subSession.channel, subSession.contactValue)})
                      </strong>
                      {" · "}
                      Khu vực:{" "}
                      <strong className="text-white">
                        {subSession.regions.length === 0
                          ? "Tất cả vùng có hàng"
                          : subSession.regions
                              .map(
                                (r) => REGION_META[r as RegionCode].shortName
                              )
                              .join(", ")}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingSub(true);
                      setSubJustSaved(false);
                    }}
                    className="font-bold text-secondary hover:underline cursor-pointer"
                  >
                    Đổi số Zalo / Email hoặc vùng nhận tin
                  </button>
                  <button
                    type="button"
                    disabled={subLoading}
                    onClick={() => void handleUnsubscribe()}
                    className="text-white/65 hover:text-white underline cursor-pointer disabled:opacity-50"
                  >
                    Huỷ nhận tin
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubscribe(e)} className="space-y-3.5">
                {/* Chuyển nhanh kênh Zalo / Email */}
                <div className="inline-flex rounded-xl bg-black/25 p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setChannel("zalo");
                      setSubError("");
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                      channel === "zalo"
                        ? "bg-secondary text-dark shadow-2xs"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Qua Zalo (Số ĐT)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChannel("email");
                      setSubError("");
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                      channel === "email"
                        ? "bg-secondary text-dark shadow-2xs"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    Qua Email
                  </button>
                </div>

                {/* Tuỳ chọn lọc vùng nhận tin (mặc định Tất cả để không bắt chọn) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-white/70 mr-1">
                    Vùng quan tâm:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubRegions([])}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      subRegions.length === 0
                        ? "bg-white text-dark border-white font-bold"
                        : "bg-white/10 text-white/85 border-white/15 hover:bg-white/15"
                    }`}
                  >
                    Tất cả vùng
                  </button>
                  {COMMUNITY_REGIONS.map((reg) => {
                    const active = subRegions.includes(reg);
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => toggleSubRegion(reg)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? "bg-white text-dark border-white font-bold"
                            : "bg-white/10 text-white/85 border-white/15 hover:bg-white/15"
                        }`}
                      >
                        {REGION_META[reg as RegionCode].shortName}
                      </button>
                    );
                  })}
                </div>

                {/* Tuỳ chọn vai trò 1 chạm nhẹ nhàng */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-white/70 mr-1">
                    Bạn là (tuỳ chọn):
                  </span>
                  {COMMUNITY_ROLES.map((r) => {
                    const active = subRole === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          setSubRole((prev) => (prev === r ? null : r))
                        }
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          active
                            ? "bg-secondary/90 text-dark border-secondary font-bold"
                            : "bg-white/10 text-white/80 border-white/15 hover:bg-white/15"
                        }`}
                      >
                        {COMMUNITY_ROLE_LABELS[r]}
                      </button>
                    );
                  })}
                </div>

                {/* Ô nhập duy nhất + Nút đăng ký */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="alert-contact-input"
                    type={channel === "zalo" ? "tel" : "email"}
                    inputMode={channel === "zalo" ? "tel" : "email"}
                    autoComplete={channel === "zalo" ? "tel" : "email"}
                    value={contact}
                    onChange={(e) => handleContactChange(e.target.value)}
                    placeholder={
                      channel === "zalo"
                        ? "Nhập SĐT Zalo (VD: 0912 345 678)..."
                        : "Nhập địa chỉ Email của bạn..."
                    }
                    className="flex-1 min-h-11 rounded-xl bg-white px-4 py-2.5 text-sm text-dark font-medium placeholder:text-gray-400 focus:outline-2 focus:outline-secondary"
                  />
                  <button
                    type="submit"
                    disabled={subLoading}
                    className="min-h-11 px-5 rounded-xl bg-secondary hover:bg-secondary-hover text-dark font-extrabold text-sm whitespace-nowrap transition shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {subLoading ? "Đang lưu..." : "Nhận bản tin"}
                  </button>
                </div>

                {/* Honeypot ẩn */}
                <input
                  type="text"
                  name="fax_number"
                  value={subHoneypot}
                  onChange={(e) => setSubHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                {subError && (
                  <p className="text-xs font-semibold text-amber-200 bg-rose-950/50 border border-rose-400/30 rounded-lg px-3 py-2">
                    {subError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 text-[11px] text-white/65">
                  <span>
                    Chỉ gửi 1 tin giá mới mỗi sáng · Không tin rác · Huỷ bất kỳ
                    lúc nào.
                  </span>
                  {isEditingSub && (
                    <button
                      type="button"
                      onClick={() => setIsEditingSub(false)}
                      className="text-white/85 underline shrink-0 cursor-pointer"
                    >
                      Đóng
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

