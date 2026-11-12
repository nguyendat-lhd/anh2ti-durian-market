import { after, NextResponse } from "next/server";
import {
  CreateFeedbackSchema,
  UpdateFeedbackSchema,
} from "@/lib/community/schemas";
import {
  createReportFeedback,
  updateReportFeedback,
  verifyCommunityToken,
} from "@/lib/community/storage";
import { notifyAdminOnFeedback } from "@/lib/community/notifications";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateFeedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message || "Dữ liệu đánh giá chưa hợp lệ.",
        },
        { status: 400 }
      );
    }

    // Honeypot chống bot spam mà không làm phiền người thật
    if (parsed.data.hp && parsed.data.hp.trim().length > 0) {
      return NextResponse.json({
        ok: true,
        id: "00000000-0000-4000-8000-000000000000",
        updateToken: "00000000000000000000000000000000",
      });
    }

    const { record, updateToken } = await createReportFeedback({
      reportDate: parsed.data.reportDate,
      rating: parsed.data.rating,
      region: parsed.data.region ?? null,
      userRole: parsed.data.userRole ?? null,
      tags: parsed.data.tags,
      note: parsed.data.note,
    });

    after(async () => {
      await notifyAdminOnFeedback(record, false);
    });

    return NextResponse.json({
      ok: true,
      id: record.id,
      updateToken,
      record,
    });
  } catch (err) {
    console.error("[POST /api/feedback] Error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Hệ thống đang bận, vui lòng thử lại sau ít giây.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = UpdateFeedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Dữ liệu bổ sung chưa đúng định dạng.",
        },
        { status: 400 }
      );
    }

    if (parsed.data.hp && parsed.data.hp.trim().length > 0) {
      return NextResponse.json({ ok: true });
    }

    const isValidToken = verifyCommunityToken(
      "feedback",
      `${parsed.data.reportDate}:${parsed.data.id}`,
      parsed.data.updateToken
    );

    if (!isValidToken) {
      return NextResponse.json(
        { ok: false, error: "Phiên cập nhật đánh giá không hợp lệ." },
        { status: 403 }
      );
    }

    const updated = await updateReportFeedback({
      id: parsed.data.id,
      reportDate: parsed.data.reportDate,
      rating: parsed.data.rating,
      region: parsed.data.region,
      userRole: parsed.data.userRole,
      tags: parsed.data.tags,
      note: parsed.data.note,
    });

    // Chỉ bắn thông báo cập nhật khi khách thực sự gửi ghi chú chữ để tránh dội nhiều tin khi đang chọn chip
    if (parsed.data.note && parsed.data.note.trim().length > 0) {
      after(async () => {
        await notifyAdminOnFeedback(updated, true);
      });
    }

    return NextResponse.json({
      ok: true,
      record: updated,
    });
  } catch (err) {
    console.error("[PATCH /api/feedback] Error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Không thể lưu thông tin bổ sung lúc này.",
      },
      { status: 500 }
    );
  }
}

