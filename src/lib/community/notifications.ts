import fs from "fs";
import path from "path";
import { get, put } from "@vercel/blob";
import { REGION_META, type RegionCode } from "@/db/constants";
import {
  COMMUNITY_ROLE_LABELS,
  FEEDBACK_RATING_LABELS,
  FEEDBACK_TAG_META,
  type AlertSubscriptionRecord,
  type CommunityRole,
  type FeedbackTagCode,
  type ReportFeedbackRecord,
} from "./schemas";
import { hasBlobStorageConfigured } from "./storage";

export interface NotificationSettings {
  larkWebhookUrl: string;
  telegramBotToken: string;
  telegramChatId: string;
  notifyOnSubscription: boolean;
  notifyOnFeedback: boolean;
  onlyAlertDiffOrNotes: boolean;
  updatedAt: string;
}

const SETTINGS_BLOB_PATH = "config/notification-settings.json";
const ADMIN_DASHBOARD_URL = "https://thitruongsaurieng.anh2ti.com/quan-tri";

function defaultSettings(): NotificationSettings {
  return {
    larkWebhookUrl: process.env.LARK_WEBHOOK_URL?.trim() || "",
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
    telegramChatId: process.env.TELEGRAM_CHAT_ID?.trim() || "",
    notifyOnSubscription: true,
    notifyOnFeedback: true,
    onlyAlertDiffOrNotes: false,
    updatedAt: "",
  };
}

function localSettingsFilePath(): string {
  return path.join(
    process.cwd(),
    "data",
    "private",
    "notification-settings.json"
  );
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const base = defaultSettings();

  if (hasBlobStorageConfigured()) {
    try {
      const res = await get(SETTINGS_BLOB_PATH, {
        access: "private",
        useCache: false,
      });
      if (res && res.statusCode === 200 && res.stream) {
        const text = await new Response(res.stream).text();
        const saved = JSON.parse(text) as Partial<NotificationSettings>;
        return {
          ...base,
          ...saved,
          larkWebhookUrl: saved.larkWebhookUrl ?? base.larkWebhookUrl,
          telegramBotToken: saved.telegramBotToken ?? base.telegramBotToken,
          telegramChatId: saved.telegramChatId ?? base.telegramChatId,
        };
      }
    } catch {
      // Chưa có file cấu hình trên Blob thì dùng mặc định
    }
  }

  if (!process.env.VERCEL) {
    try {
      const p = localSettingsFilePath();
      if (fs.existsSync(p)) {
        const saved = JSON.parse(
          fs.readFileSync(p, "utf8")
        ) as Partial<NotificationSettings>;
        return { ...base, ...saved };
      }
    } catch {
      // Ignore
    }
  }

  return base;
}

export async function saveNotificationSettings(
  input: Partial<NotificationSettings>
): Promise<NotificationSettings> {
  const current = await getNotificationSettings();
  const next: NotificationSettings = {
    larkWebhookUrl: (input.larkWebhookUrl ?? current.larkWebhookUrl).trim(),
    telegramBotToken: (
      input.telegramBotToken ?? current.telegramBotToken
    ).trim(),
    telegramChatId: (input.telegramChatId ?? current.telegramChatId).trim(),
    notifyOnSubscription:
      input.notifyOnSubscription ?? current.notifyOnSubscription,
    notifyOnFeedback: input.notifyOnFeedback ?? current.notifyOnFeedback,
    onlyAlertDiffOrNotes:
      input.onlyAlertDiffOrNotes ?? current.onlyAlertDiffOrNotes,
    updatedAt: new Date().toISOString(),
  };

  let saved = false;
  if (hasBlobStorageConfigured()) {
    await put(SETTINGS_BLOB_PATH, JSON.stringify(next, null, 2), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    saved = true;
  }

  if (!process.env.VERCEL) {
    try {
      const filePath = localSettingsFilePath();
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(next, null, 2), "utf8");
      saved = true;
    } catch {
      // Ignore
    }
  }

  if (!saved) {
    throw new Error("Chưa thể lưu cấu hình thông báo.");
  }

  return next;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendToLarkWebhook(
  webhookUrl: string,
  title: string,
  headerColor: "green" | "orange" | "red" | "wathet",
  markdownBody: string
): Promise<void> {
  const payload = {
    msg_type: "interactive",
    card: {
      header: {
        title: {
          tag: "plain_text",
          content: title,
        },
        template: headerColor,
      },
      elements: [
        {
          tag: "div",
          text: {
            tag: "lark_md",
            content: markdownBody,
          },
        },
        {
          tag: "action",
          actions: [
            {
              tag: "button",
              text: {
                tag: "plain_text",
                content: "Mở trang Quản trị (/quan-tri)",
              },
              type: "primary",
              url: ADMIN_DASHBOARD_URL,
            },
          ],
        },
      ],
    },
  };

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Lark Webhook trả về mã lỗi ${res.status}`);
  }
}

async function sendToTelegram(
  botToken: string,
  chatId: string,
  htmlText: string
): Promise<void> {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: htmlText,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Telegram API trả về ${res.status}: ${errBody}`);
  }
}

export async function dispatchAdminAlert(params: {
  title: string;
  larkColor: "green" | "orange" | "red" | "wathet";
  larkMd: string;
  telegramHtml: string;
  overrideSettings?: NotificationSettings;
}): Promise<{ larkSent: boolean; telegramSent: boolean }> {
  const settings =
    params.overrideSettings ?? (await getNotificationSettings());

  let larkSent = false;
  let telegramSent = false;

  const tasks: Promise<void>[] = [];

  if (settings.larkWebhookUrl) {
    tasks.push(
      sendToLarkWebhook(
        settings.larkWebhookUrl,
        params.title,
        params.larkColor,
        params.larkMd
      ).then(() => {
        larkSent = true;
      })
    );
  }

  if (settings.telegramBotToken && settings.telegramChatId) {
    tasks.push(
      sendToTelegram(
        settings.telegramBotToken,
        settings.telegramChatId,
        params.telegramHtml
      ).then(() => {
        telegramSent = true;
      })
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }

  return { larkSent, telegramSent };
}

export async function notifyAdminOnSubscription(
  record: AlertSubscriptionRecord
): Promise<void> {
  try {
    const settings = await getNotificationSettings();
    if (!settings.notifyOnSubscription) return;
    if (
      !settings.larkWebhookUrl &&
      !(settings.telegramBotToken && settings.telegramChatId)
    ) {
      return;
    }

    const channelLabel = record.channel === "zalo" ? "Zalo (SĐT)" : "Email";
    const regionLabel =
      record.regions.length === 0
        ? "Tất cả vùng"
        : record.regions
            .map((r) => REGION_META[r as RegionCode]?.shortName ?? r)
            .join(", ");
    const roleLabel = record.userRole
      ? COMMUNITY_ROLE_LABELS[record.userRole as CommunityRole]
      : "Chưa chọn";

    const title = `🔔 Khách mới đăng ký nhận giá qua ${channelLabel}`;
    const larkMd = [
      `**Kênh nhận:** ${channelLabel}`,
      `**Thông tin liên hệ:** \`${record.contactValue}\``,
      `**Vùng quan tâm:** ${regionLabel}`,
      `**Vai trò:** ${roleLabel}`,
    ].join("\n");

    const telegramHtml = [
      `<b>🔔 Khách mới đăng ký nhận giá sáng</b>`,
      `• <b>Kênh:</b> ${escapeHtml(channelLabel)}`,
      `• <b>Liên hệ:</b> <code>${escapeHtml(record.contactValue)}</code>`,
      `• <b>Vùng:</b> ${escapeHtml(regionLabel)}`,
      `• <b>Vai trò:</b> ${escapeHtml(roleLabel)}`,
      `👉 <a href="${ADMIN_DASHBOARD_URL}">Xem danh sách trên /quan-tri</a>`,
    ].join("\n");

    await dispatchAdminAlert({
      title,
      larkColor: "green",
      larkMd,
      telegramHtml,
      overrideSettings: settings,
    });
  } catch (err) {
    console.error("[notifyAdminOnSubscription] Error:", err);
  }
}

export async function notifyAdminOnFeedback(
  record: ReportFeedbackRecord,
  isPatchEnrichment: boolean
): Promise<void> {
  try {
    const settings = await getNotificationSettings();
    if (!settings.notifyOnFeedback) return;
    if (
      !settings.larkWebhookUrl &&
      !(settings.telegramBotToken && settings.telegramChatId)
    ) {
      return;
    }

    const hasNote = record.note.trim().length > 0;
    const isDiff = record.rating !== "accurate";

    if (settings.onlyAlertDiffOrNotes && !isDiff && !hasNote) {
      return;
    }

    // Khi người dùng bấm chip lặt vặt ở Bước 2, chỉ bắn tin bổ sung nếu có ghi chú chữ hoặc báo lệch cụ thể
    if (isPatchEnrichment && !hasNote && record.tags.length === 0) {
      return;
    }

    const ratingLabel = FEEDBACK_RATING_LABELS[record.rating];
    const regionLabel = record.region
      ? REGION_META[record.region as RegionCode]?.shortName ?? record.region
      : "Chưa chọn vùng";
    const roleLabel = record.userRole
      ? COMMUNITY_ROLE_LABELS[record.userRole]
      : "Người xem";
    const tagsLabel =
      record.tags.length > 0
        ? record.tags
            .map((t) => FEEDBACK_TAG_META[t as FeedbackTagCode]?.label ?? t)
            .join(", ")
        : "Không chọn thêm";

    const color: "green" | "orange" | "red" =
      record.rating === "accurate"
        ? "green"
        : record.rating === "slight_diff"
          ? "orange"
          : "red";

    const prefix = isPatchEnrichment ? "📝 Bổ sung đánh giá" : "📊 Đánh giá mới";
    const title = `${prefix} (${record.reportDate}): ${ratingLabel}`;

    const larkLines = [
      `**Mức đánh giá:** ${ratingLabel}`,
      `**Khu vực & Vai trò:** ${regionLabel} · ${roleLabel}`,
      `**Chi tiết chọn:** ${tagsLabel}`,
    ];
    if (hasNote) {
      larkLines.push(`**Ghi chú thực tế:** "${record.note}"`);
    }

    const tgLines = [
      `<b>${escapeHtml(title)}</b>`,
      `• <b>Khu vực:</b> ${escapeHtml(regionLabel)} (${escapeHtml(roleLabel)})`,
      `• <b>Tín hiệu:</b> ${escapeHtml(tagsLabel)}`,
    ];
    if (hasNote) {
      tgLines.push(`• <b>Ghi chú giá thực tế:</b> "${escapeHtml(record.note)}"`);
    }
    tgLines.push(
      `👉 <a href="${ADMIN_DASHBOARD_URL}">Mở bảng tổng hợp /quan-tri</a>`
    );

    await dispatchAdminAlert({
      title,
      larkColor: color,
      larkMd: larkLines.join("\n"),
      telegramHtml: tgLines.join("\n"),
      overrideSettings: settings,
    });
  } catch (err) {
    console.error("[notifyAdminOnFeedback] Error:", err);
  }
}

