import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "anh2ti_admin_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày để mở lại trên điện thoại không phải nhập lại mật khẩu

function getSigningKey(): string {
  return (
    process.env.COMMUNITY_SIGNING_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.ADMIN_PASSCODE ||
    "anh2ti-admin-fallback-key"
  );
}

export function verifyAdminPasscode(candidate: string): boolean {
  const configured = process.env.ADMIN_PASSCODE?.trim();
  if (!configured) return false;
  const a = Buffer.from(configured, "utf8");
  const b = Buffer.from(candidate.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionCookieValue(): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = `admin:${exp}`;
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("hex");
  return `${exp}.${sig}`;
}

export function verifyAdminSessionCookieValue(
  rawValue?: string | null
): boolean {
  if (!rawValue) return false;
  const parts = rawValue.split(".");
  if (parts.length !== 2) return false;
  const [expStr, candidateSig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return false;
  }

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(`admin:${expStr}`)
    .digest("hex");

  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(candidateSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const cookie = store.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionCookieValue(cookie);
}

