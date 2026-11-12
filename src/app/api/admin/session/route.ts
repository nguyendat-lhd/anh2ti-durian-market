import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionCookieValue,
  verifyAdminPasscode,
} from "@/lib/community/admin-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string };
    const passcode = body.passcode ?? "";

    if (!verifyAdminPasscode(passcode)) {
      return NextResponse.json(
        { ok: false, error: "Mật khẩu quản trị chưa đúng." },
        { status: 401 }
      );
    }

    const token = createAdminSessionCookieValue();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 ngày
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể đăng nhập lúc này." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}

