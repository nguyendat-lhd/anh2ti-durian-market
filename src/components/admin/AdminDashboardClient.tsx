"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { REGION_META, type RegionCode } from "@/db/constants";
import {
  COMMUNITY_REGIONS,
  COMMUNITY_ROLE_LABELS,
  FEEDBACK_RATING_LABELS,
  FEEDBACK_TAG_META,
  type AlertSubscriptionRecord,
  type CommunityRegion,
  type CommunityRole,
  type FeedbackRating,
  type FeedbackTagCode,
  type ReportFeedbackRecord,
} from "@/lib/community/schemas";
import type { NotificationSettings } from "@/lib/community/notifications";

interface AdminDashboardClientProps {
  feedback: ReportFeedbackRecord[];
  subscriptions: AlertSubscriptionRecord[];
  initialSettings: NotificationSettings;
}

type AdminTab = "subscribers" | "feedback" | "notifications";

function formatDateTimeVi(iso: string): string {
  if (!iso) return "--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateVi(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const escapeCsvCell = (val: string) => {
    const cleaned = val.replace(/"/g, '""');
    return `"${cleaned}"`;
  };
  const csvContent =
    "\uFEFF" +
    [headers, ...rows]
      .map((r) => r.map((c) => escapeCsvCell(c)).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminDashboardClient({
  feedback,
  subscriptions,
  initialSettings,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("subscribers");
  const [copiedLabel, setCopiedLabel] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Filters cho danh sách khách nhận tin
  const [subChannelFilter, setSubChannelFilter] = useState<
    "all" | "zalo" | "email"
  >("all");
  const [subRegionFilter, setSubRegionFilter] = useState<
    "all" | CommunityRegion
  >("all");
  const [showUnsubscribed, setShowUnsubscribed] = useState(false);

  // Filters cho danh sách đánh giá bản tin
  const [fbDateFilter, setFbDateFilter] = useState<string>("all");
  const [fbRatingFilter, setFbRatingFilter] = useState<
    "all" | "diff_only" | "notes_only"
  >("all");

  // State cài đặt thông báo Lark / Telegram
  const [larkWebhookUrl, setLarkWebhookUrl] = useState(
    initialSettings.larkWebhookUrl
  );
  const [telegramBotToken, setTelegramBotToken] = useState(
    initialSettings.telegramBotToken
  );
  const [telegramChatId, setTelegramChatId] = useState(
    initialSettings.telegramChatId
  );
  const [notifyOnSubscription, setNotifyOnSubscription] = useState(
    initialSettings.notifyOnSubscription
  );
  const [notifyOnFeedback, setNotifyOnFeedback] = useState(
    initialSettings.notifyOnFeedback
  );
  const [onlyAlertDiffOrNotes, setOnlyAlertDiffOrNotes] = useState(
    initialSettings.onlyAlertDiffOrNotes
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const activeSubscribers = useMemo(
    () => subscriptions.filter((s) => s.status === "active"),
    [subscriptions]
  );
  const zaloActiveCount = useMemo(
    () => activeSubscribers.filter((s) => s.channel === "zalo").length,
    [activeSubscribers]
  );
  const emailActiveCount = useMemo(
    () => activeSubscribers.filter((s) => s.channel === "email").length,
    [activeSubscribers]
  );

  const accurateCount = useMemo(
    () => feedback.filter((f) => f.rating === "accurate").length,
    [feedback]
  );
  const diffCount = useMemo(
    () => feedback.filter((f) => f.rating !== "accurate").length,
    [feedback]
  );

  const uniqueReportDates = useMemo(() => {
    const set = new Set<string>();
    for (const f of feedback) set.add(f.reportDate);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [feedback]);

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((s) => {
      if (!showUnsubscribed && s.status !== "active") return false;
      if (subChannelFilter !== "all" && s.channel !== subChannelFilter)
        return false;
      if (subRegionFilter !== "all") {
        // Khách chọn "Tất cả vùng" (mảng rỗng) hoặc có chọn vùng này đều thuộc nhóm nhận tin của vùng đó
        if (s.regions.length > 0 && !s.regions.includes(subRegionFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [subscriptions, showUnsubscribed, subChannelFilter, subRegionFilter]);

  const filteredFeedback = useMemo(() => {
    return feedback.filter((f) => {
      if (fbDateFilter !== "all" && f.reportDate !== fbDateFilter) return false;
      if (fbRatingFilter === "diff_only" && f.rating === "accurate")
        return false;
      if (fbRatingFilter === "notes_only" && f.note.trim().length === 0)
        return false;
      return true;
    });
  }, [feedback, fbDateFilter, fbRatingFilter]);

  const regionalBiasSummary = useMemo(() => {
    return COMMUNITY_REGIONS.map((reg) => {
      const rows = filteredFeedback.filter((f) => f.region === reg);
      const higher = rows.filter((r) => r.tags.includes("actual_higher")).length;
      const lower = rows.filter((r) => r.tags.includes("actual_lower")).length;
      const accurate = rows.filter((r) => r.rating === "accurate").length;
      return {
        region: reg,
        label: REGION_META[reg as RegionCode].shortName,
        total: rows.length,
        accurate,
        higher,
        lower,
      };
    });
  }, [filteredFeedback]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(""), 2200);
    } catch {
      // Fallback
    }
  };

  const handleCopyAllZalo = () => {
    const phones = filteredSubscriptions
      .filter((s) => s.channel === "zalo" && s.status === "active")
      .map((s) => s.contactValue);
    void copyText(phones.join("\n"), `Đã copy ${phones.length} SĐT Zalo`);
  };

  const handleCopyAllEmails = () => {
    const emails = filteredSubscriptions
      .filter((s) => s.channel === "email" && s.status === "active")
      .map((s) => s.contactValue);
    void copyText(emails.join(", "), `Đã copy ${emails.length} Email`);
  };

  const handleExportSubscribersCsv = () => {
    const headers = [
      "Kênh",
      "SĐT Zalo / Email",
      "Khu vực đăng ký",
      "Vai trò",
      "Trạng thái",
      "Ngày đăng ký",
    ];
    const rows = filteredSubscriptions.map((s) => [
      s.channel === "zalo" ? "Zalo" : "Email",
      s.contactValue,
      s.regions.length === 0
        ? "Tất cả vùng"
        : s.regions
            .map((r) => REGION_META[r as RegionCode]?.shortName ?? r)
            .join("; "),
      s.userRole ? COMMUNITY_ROLE_LABELS[s.userRole as CommunityRole] : "",
      s.status === "active" ? "Đang nhận" : "Đã huỷ",
      formatDateTimeVi(s.updatedAt),
    ]);
    downloadCsv("danh-sach-nhan-tin-anh2ti.csv", headers, rows);
  };

  const handleExportFeedbackCsv = () => {
    const headers = [
      "Ngày bản tin",
      "Mức đánh giá",
      "Khu vực",
      "Vai trò",
      "Tín hiệu chọn",
      "Ghi chú thực tế",
      "Thời gian gửi",
    ];
    const rows = filteredFeedback.map((f) => [
      f.reportDate,
      FEEDBACK_RATING_LABELS[f.rating as FeedbackRating] ?? f.rating,
      f.region ? REGION_META[f.region as RegionCode]?.shortName ?? f.region : "",
      f.userRole ? COMMUNITY_ROLE_LABELS[f.userRole] : "",
      f.tags
        .map((t) => FEEDBACK_TAG_META[t as FeedbackTagCode]?.label ?? t)
        .join("; "),
      f.note,
      formatDateTimeVi(f.updatedAt),
    ]);
    downloadCsv("danh-gia-ban-tin-anh2ti.csv", headers, rows);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  const handleLogout = async () => {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.refresh();
  };

  const handleSaveSettings = async (sendTest: boolean) => {
    setSavingSettings(true);
    setSettingsMessage(null);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          larkWebhookUrl,
          telegramBotToken,
          telegramChatId,
          notifyOnSubscription,
          notifyOnFeedback,
          onlyAlertDiffOrNotes,
          sendTest,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Lưu cấu hình chưa thành công.");
      }
      setSettingsMessage({
        type: "ok",
        text: sendTest
          ? "Đã lưu cấu hình và bắn tin thử nghiệm thành công! Hãy kiểm tra nhóm Lark / Telegram của bạn."
          : "Đã lưu cấu hình thông báo thành công.",
      });
    } catch (err) {
      setSettingsMessage({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Có lỗi khi lưu cấu hình thông báo.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const hasWebhookConfigured = Boolean(
    larkWebhookUrl.trim() || (telegramBotToken.trim() && telegramChatId.trim())
  );

  return (
    <main className="flex-1 bg-[#f6f7ee] py-6 sm:py-10 px-4 sm:px-6">
      <div className="container mx-auto max-w-6xl space-y-6">
        {/* Thanh tiêu đề Quản trị */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/90 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cream text-primary border border-primary/25">
                Trang Quản Trị Nội Bộ
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  hasWebhookConfigured
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                {hasWebhookConfigured
                  ? "● Đang bật bắn thông báo tự động"
                  : "○ Chưa gắn Webhook Lark / Telegram"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-dark mt-1">
              Theo Dõi Khách Đăng Ký & Phản Hồi Bản Tin
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              className="min-h-10 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs sm:text-sm transition cursor-pointer"
            >
              {refreshing ? "Đang tải..." : "↻ Làm mới"}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-10 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-xs sm:text-sm transition cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        </div>

        {/* 4 Ô KPI Tổng quan (2x2 trên điện thoại, 4 cột trên máy tính) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-2xs">
            <div className="text-xs font-semibold text-gray-500">
              Khách nhận qua Zalo
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-primary tabular-nums mt-1">
              {zaloActiveCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Số điện thoại đang hoạt động
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-2xs">
            <div className="text-xs font-semibold text-gray-500">
              Khách nhận qua Email
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-dark tabular-nums mt-1">
              {emailActiveCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Địa chỉ email đang hoạt động
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-2xs">
            <div className="text-xs font-semibold text-gray-500">
              Đánh giá Sát thực tế
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
              {accurateCount}
              <span className="text-sm font-bold text-gray-400 ml-1">
                / {feedback.length}
              </span>
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              {feedback.length > 0
                ? `${Math.round((accurateCount / feedback.length) * 100)}% tổng lượt chấm`
                : "Chưa có lượt chấm"}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-2xs">
            <div className="text-xs font-semibold text-gray-500">
              Báo Lệch nhẹ / Chưa sát
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums mt-1">
              {diffCount}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Cần xem để hiệu chỉnh giá
            </div>
          </div>
        </div>

        {/* Cụm 3 Tab chuyển mục cao thoáng dễ bấm trên điện thoại */}
        <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-gray-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("subscribers")}
            className={`min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === "subscribers"
                ? "bg-primary text-white shadow-2xs"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            🔔 Khách nhận tin ({activeSubscribers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("feedback")}
            className={`min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === "feedback"
                ? "bg-primary text-white shadow-2xs"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            📊 Đánh giá ({feedback.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("notifications")}
            className={`min-h-11 px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === "notifications"
                ? "bg-primary text-white shadow-2xs"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            ⚙️ Báo qua Lark / Tele
          </button>
        </div>

        {copiedLabel && (
          <div className="rounded-xl bg-emerald-700 text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-sm">
            ✓ {copiedLabel}
          </div>
        )}

        {/* =================================================================
            TAB 1: DANH SÁCH KHÁCH ĐĂNG KÝ ZALO / EMAIL
           ================================================================= */}
        {activeTab === "subscribers" && (
          <div className="bg-white rounded-2xl border border-gray-200/90 p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "Tất cả kênh" },
                    { id: "zalo", label: "Zalo (SĐT)" },
                    { id: "email", label: "Email" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubChannelFilter(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      subChannelFilter === item.id
                        ? "bg-dark text-white border-dark"
                        : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <span className="text-gray-300 mx-1">|</span>

                <button
                  type="button"
                  onClick={() => setSubRegionFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    subRegionFilter === "all"
                      ? "bg-primary text-white border-primary"
                      : "bg-gray-50 text-gray-700 border-gray-200"
                  }`}
                >
                  Mọi vùng
                </button>
                {COMMUNITY_REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setSubRegionFilter(reg)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      subRegionFilter === reg
                        ? "bg-primary text-white border-primary"
                        : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    {REGION_META[reg as RegionCode].shortName}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyAllZalo}
                  disabled={zaloActiveCount === 0}
                  className="px-3 py-2 rounded-xl bg-cream hover:bg-secondary/35 text-primary border border-primary/25 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Copy tất cả SĐT Zalo
                </button>
                <button
                  type="button"
                  onClick={handleCopyAllEmails}
                  disabled={emailActiveCount === 0}
                  className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-dark text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Copy tất cả Email
                </button>
                <button
                  type="button"
                  onClick={handleExportSubscribersCsv}
                  disabled={filteredSubscriptions.length === 0}
                  className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary-hover text-dark text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  ↓ Xuất Excel (.csv)
                </button>
              </div>
            </div>

            {filteredSubscriptions.length === 0 ? (
              <div className="py-12 text-center text-sm text-gray-500">
                Chưa có khách đăng ký nhận bản tin ở bộ lọc hiện tại. Khi khách
                điền SĐT Zalo hoặc Email trên trang chủ, thông tin sẽ hiện ngay
                tại đây.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredSubscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            sub.channel === "zalo"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {sub.channel === "zalo" ? "Zalo" : "Email"}
                        </span>

                        <a
                          href={
                            sub.channel === "zalo"
                              ? `https://zalo.me/${sub.contactValue}`
                              : `mailto:${sub.contactValue}`
                          }
                          target={sub.channel === "zalo" ? "_blank" : undefined}
                          rel="noopener noreferrer"
                          className="font-extrabold text-base text-dark hover:text-primary hover:underline tabular-nums"
                        >
                          {sub.contactValue}
                        </a>

                        <button
                          type="button"
                          onClick={() =>
                            void copyText(
                              sub.contactValue,
                              `Đã copy ${sub.contactValue}`
                            )
                          }
                          className="text-[11px] font-bold text-primary bg-cream px-2 py-0.5 rounded border border-primary/20 cursor-pointer"
                        >
                          Copy
                        </button>

                        {sub.status !== "active" && (
                          <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                            Đã huỷ nhận
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-gray-600">
                        Vùng quan tâm:{" "}
                        <strong className="text-dark">
                          {sub.regions.length === 0
                            ? "Tất cả vùng"
                            : sub.regions
                                .map(
                                  (r) =>
                                    REGION_META[r as RegionCode]?.shortName ?? r
                                )
                                .join(", ")}
                        </strong>
                        {sub.userRole && (
                          <>
                            {" · "}Vai trò:{" "}
                            <strong>
                              {
                                COMMUNITY_ROLE_LABELS[
                                  sub.userRole as CommunityRole
                                ]
                              }
                            </strong>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-gray-400 tabular-nums shrink-0">
                      {formatDateTimeVi(sub.updatedAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showUnsubscribed}
                  onChange={(e) => setShowUnsubscribed(e.target.checked)}
                  className="accent-primary"
                />
                <span>Hiện cả người đã bấm huỷ nhận tin</span>
              </label>
              <span>Bấm vào SĐT để mở thẳng chat Zalo</span>
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 2: ĐÁNH GIÁ CHẤT LƯỢNG BẢN TIN & GHI CHÚ THỰC ĐỊA
           ================================================================= */}
        {activeTab === "feedback" && (
          <div className="space-y-4">
            {/* Bảng tóm tắt độ lệch theo 3 vùng để hiệu chỉnh giá */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {regionalBiasSummary.map((st) => (
                <div
                  key={st.region}
                  className="bg-white rounded-2xl p-4 border border-gray-200/90 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-dark">{st.label}</span>
                    <span className="text-xs font-bold text-gray-500">
                      {st.total} lượt chấm
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-emerald-700 font-bold">
                      Sát: {st.accurate}
                    </span>
                    <span className="text-amber-700 font-bold">
                      Báo thực tế CAO hơn: {st.higher}
                    </span>
                    <span className="text-rose-700 font-bold">
                      Báo THẤP hơn: {st.lower}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/90 p-4 sm:p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={fbDateFilter}
                    onChange={(e) => setFbDateFilter(e.target.value)}
                    className="rounded-xl border border-gray-300 px-3 py-1.5 text-xs font-bold text-dark bg-white"
                  >
                    <option value="all">Tất cả ngày bản tin</option>
                    {uniqueReportDates.map((d) => (
                      <option key={d} value={d}>
                        Bản tin {formatDateVi(d)}
                      </option>
                    ))}
                  </select>

                  {(
                    [
                      { id: "all", label: "Mọi đánh giá" },
                      { id: "diff_only", label: "Chỉ xem Báo lệch" },
                      { id: "notes_only", label: "Có ghi chú giá" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFbRatingFilter(item.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                        fbRatingFilter === item.id
                          ? "bg-primary text-white border-primary"
                          : "bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleExportFeedbackCsv}
                  disabled={filteredFeedback.length === 0}
                  className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary-hover text-dark text-xs font-extrabold cursor-pointer self-start sm:self-auto disabled:opacity-50"
                >
                  ↓ Xuất Excel (.csv)
                </button>
              </div>

              {filteredFeedback.length === 0 ? (
                <div className="py-12 text-center text-sm text-gray-500">
                  Chưa có đánh giá nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredFeedback.map((fb) => {
                    const badgeStyle =
                      fb.rating === "accurate"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : fb.rating === "slight_diff"
                          ? "bg-amber-50 text-amber-900 border-amber-200"
                          : "bg-rose-50 text-rose-800 border-rose-200";
                    return (
                      <div key={fb.id} className="py-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}
                            >
                              {FEEDBACK_RATING_LABELS[fb.rating]}
                            </span>
                            <span className="text-xs font-bold text-dark">
                              Bản tin {formatDateVi(fb.reportDate)}
                            </span>
                            {fb.region && (
                              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-cream text-primary">
                                {REGION_META[fb.region as RegionCode]?.shortName}
                              </span>
                            )}
                            {fb.userRole && (
                              <span className="text-xs text-gray-600">
                                • {COMMUNITY_ROLE_LABELS[fb.userRole]}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-gray-400 tabular-nums">
                            {formatDateTimeVi(fb.updatedAt)}
                          </span>
                        </div>

                        {fb.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {fb.tags.map((t) => (
                              <span
                                key={t}
                                className="text-[11px] font-semibold bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-md"
                              >
                                {FEEDBACK_TAG_META[t as FeedbackTagCode]
                                  ?.label ?? t}
                              </span>
                            ))}
                          </div>
                        )}

                        {fb.note.trim().length > 0 && (
                          <div className="rounded-xl bg-[#fafbf4] border border-primary/20 px-3.5 py-2.5 text-xs sm:text-sm text-dark font-medium">
                            💬 Ghi chú thực tế:{" "}
                            <strong>&ldquo;{fb.note}&rdquo;</strong>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =================================================================
            TAB 3: CÀI ĐẶT BẮN THÔNG BÁO TỨC THÌ (LARK / TELEGRAM)
           ================================================================= */}
        {activeTab === "notifications" && (
          <div className="bg-white rounded-2xl border border-gray-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-dark">
                Nhận Tin Báo Tự Động Về Điện Thoại Khi Có Khách Điền
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                Bạn có thể dán <strong>Lark Webhook</strong> hoặc{" "}
                <strong>Telegram Bot</strong> (hoặc cả hai). Ngay khi khách bấm
                đăng ký Zalo/Email hay báo giá thực địa, điện thoại bạn sẽ nhận
                được thông báo ngay.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Khối Lark Webhook */}
              <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2.5">
                <div className="font-bold text-sm text-dark">
                  Cách 1: Nhận qua nhóm Lark (Khuyên dùng nếu bạn dùng Lark)
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Mở nhóm Lark trên máy tính → <em>Cài đặt nhóm → Bot → Thêm Bot → Custom Bot</em> → copy đường dẫn Webhook dán vào đây:
                </p>
                <input
                  type="url"
                  value={larkWebhookUrl}
                  onChange={(e) => setLarkWebhookUrl(e.target.value)}
                  placeholder="https://open.larksuite.com/open-apis/bot/v2/hook/..."
                  className="w-full min-h-10 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-dark focus:border-primary focus:outline-none"
                />
              </div>

              {/* Khối Telegram Bot */}
              <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2.5">
                <div className="font-bold text-sm text-dark">
                  Cách 2: Nhận qua Telegram Bot
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Tạo bot từ <code>@BotFather</code> để lấy Token và điền{" "}
                  <code>Chat ID</code> cá nhân hoặc nhóm của bạn:
                </p>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    placeholder="Telegram Bot Token (VD: 7123456:AAH...)"
                    className="w-full min-h-10 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-dark focus:border-primary focus:outline-none"
                  />
                  <input
                    type="text"
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
                    placeholder="Telegram Chat ID (VD: -100123456789 hoặc 987654321)"
                    className="w-full min-h-10 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-dark focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-gray-100 text-xs sm:text-sm text-gray-700">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnSubscription}
                  onChange={(e) => setNotifyOnSubscription(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                <span>
                  Báo ngay mỗi khi có <strong>khách đăng ký Zalo / Email mới</strong>
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnFeedback}
                  onChange={(e) => setNotifyOnFeedback(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                <span>
                  Báo khi có <strong>khách đánh giá độ sát giá bản tin</strong>
                </span>
              </label>

              {notifyOnFeedback && (
                <label className="flex items-center gap-2.5 pl-6 cursor-pointer text-gray-600">
                  <input
                    type="checkbox"
                    checked={onlyAlertDiffOrNotes}
                    onChange={(e) => setOnlyAlertDiffOrNotes(e.target.checked)}
                    className="accent-primary w-4 h-4"
                  />
                  <span>
                    Chỉ báo khi khách chấm <em>Lệch giá / Chưa sát</em> hoặc có
                    viết ghi chú chữ (đỡ ồn khi nhiều người bấm Sát giá)
                  </span>
                </label>
              )}
            </div>

            {settingsMessage && (
              <div
                className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold border ${
                  settingsMessage.type === "ok"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {settingsMessage.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings(false)}
                className="min-h-11 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-60"
              >
                {savingSettings ? "Đang xử lý..." : "Lưu cấu hình"}
              </button>
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings(true)}
                className="min-h-11 px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-hover text-dark font-extrabold text-xs sm:text-sm transition cursor-pointer disabled:opacity-60"
              >
                Lưu & Gửi tin thử nghiệm ngay
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

