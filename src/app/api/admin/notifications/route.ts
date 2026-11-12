import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/community/admin-auth";
import {
  dispatchAdminAlert,
  saveNotificationSettings,
  type NotificationSettings,
} from "@/lib/community/notifications";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { ok: false, error: "Phiên đăng nhập quản trị đã hết hạn." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Partial<NotificationSettings> & {
      sendTest?: boolean;
    };

    const saved = await saveNotificationSettings({
      larkWebhookUrl: body.larkWebhookUrl,
      telegramBotToken: body.telegramBotToken,
      telegramChatId: body.telegramChatId,
      notifyOnSubscription: body.notifyOnSubscription,
      notifyOnFeedback: body.notifyOnFeedback,
      onlyAlertDiffOrNotes: body.onlyAlertDiffOrNotes,
    });

    if (body.sendTest) {
      if (
        !saved.larkWebhookUrl &&
        !(saved.telegramBotToken && saved.telegramChatId)
      ) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Vui lòng dán Lark Webhook URL hoặc Telegram Bot Token + Chat ID trước khi gửi thử.",
          },
          { status: 400 }
        );
      }

      const testResult = await dispatchAdminAlert({
        title: "✅ Kết nối thông báo Giá Sầu Riêng Anh 2 Tí thành công!",
        larkColor: "green",
        larkMd: [
          "Từ giờ hệ thống sẽ tự động báo về đây mỗi khi có:",
          "• **Khách đăng ký mới** qua Zalo (SĐT) hoặc Email",
          "• **Nhà vườn / Thương lái chấm điểm & ghi chú** giá thực tế tại địa phương",
        ].join("\n"),
        telegramHtml: [
          "<b>✅ Kết nối thông báo Giá Sầu Riêng Anh 2 Tí thành công!</b>",
          "Hệ thống sẽ tự báo về đây mỗi khi có khách để lại SĐT Zalo / Email hoặc chấm điểm bản tin.",
        ].join("\n"),
        overrideSettings: saved,
      });

      if (!testResult.larkSent && !testResult.telegramSent) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Đã lưu cấu hình nhưng gửi tin thử chưa thành công. Hãy kiểm tra lại đường link Webhook hoặc Token/Chat ID.",
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        settings: saved,
        testResult,
      });
    }

    return NextResponse.json({
      ok: true,
      settings: saved,
    });
  } catch (err) {
    console.error("[POST /api/admin/notifications] Error:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Không thể lưu cấu hình thông báo.",
      },
      { status: 500 }
    );
  }
}

