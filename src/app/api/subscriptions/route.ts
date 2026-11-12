import { after, NextResponse } from "next/server";
import {
  CreateSubscriptionSchema,
  UnsubscribeSchema,
  detectContactChannel,
  normalizeEmail,
  normalizeVnZaloPhone,
} from "@/lib/community/schemas";
import {
  unsubscribeAlertSubscription,
  upsertAlertSubscription,
  verifyCommunityToken,
} from "@/lib/community/storage";
import { notifyAdminOnSubscription } from "@/lib/community/notifications";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateSubscriptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Vui lòng kiểm tra lại số điện thoại Zalo hoặc Email.",
        },
        { status: 400 }
      );
    }

    // Honeypot chống spam bot
    if (parsed.data.hp && parsed.data.hp.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        channel: parsed.data.channel,
        maskedContact: "***",
      });
    }

    // Tự động nhận diện nếu bà con dán Email vào ô Zalo hoặc ngược lại
    const effectiveChannel = detectContactChannel(
      parsed.data.contact,
      parsed.data.channel
    );

    const normalizedContact =
      effectiveChannel === "zalo"
        ? normalizeVnZaloPhone(parsed.data.contact)
        : normalizeEmail(parsed.data.contact);

    if (!normalizedContact) {
      return NextResponse.json(
        {
          ok: false,
          error:
            effectiveChannel === "zalo"
              ? "Số điện thoại Zalo chưa đúng (vui lòng nhập đủ 10 số, VD: 0912345678)."
              : "Địa chỉ Email chưa đúng định dạng (VD: tenban@gmail.com).",
        },
        { status: 400 }
      );
    }

    const { record, unsubscribeToken } = await upsertAlertSubscription({
      channel: effectiveChannel,
      normalizedContact,
      regions: parsed.data.regions,
      userRole: parsed.data.userRole ?? null,
      sourceDate: parsed.data.sourceDate,
    });

    after(async () => {
      await notifyAdminOnSubscription(record);
    });

    return NextResponse.json({
      ok: true,
      id: record.id,
      channel: record.channel,
      contactValue: record.contactValue,
      regions: record.regions,
      unsubscribeToken,
    });
  } catch (err) {
    console.error("[POST /api/subscriptions] Error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Chưa thể lưu đăng ký lúc này, vui lòng thử lại sau ít giây.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const parsed = UnsubscribeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Thông tin huỷ đăng ký không hợp lệ." },
        { status: 400 }
      );
    }

    const isValid = verifyCommunityToken(
      "subscription",
      `${parsed.data.channel}:${parsed.data.id}`,
      parsed.data.unsubscribeToken
    );

    if (!isValid) {
      return NextResponse.json(
        { ok: false, error: "Mã xác thực huỷ nhận tin không hợp lệ." },
        { status: 403 }
      );
    }

    await unsubscribeAlertSubscription({
      id: parsed.data.id,
      channel: parsed.data.channel,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/subscriptions] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Không thể huỷ đăng ký lúc này." },
      { status: 500 }
    );
  }
}

