"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockClosedIcon } from "@heroicons/react/20/solid";

export function AdminLoginForm() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError("Vui lòng nhập mật khẩu quản trị.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Mật khẩu chưa đúng.");
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể đăng nhập lúc này."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-cream/60 py-14 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
        <div className="w-11 h-11 rounded-full bg-cream border border-primary/20 flex items-center justify-center mb-4">
          <LockClosedIcon className="w-5 h-5 text-primary" />
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-dark">
          Quản Trị Bản Tin Anh 2 Tí
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 mt-1 mb-5">
          Xem danh sách SĐT Zalo / Email khách đăng ký, đánh giá chất lượng bản
          tin và cài đặt nhận thông báo tức thì.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="admin-passcode"
              className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5"
            >
              Mật khẩu quản trị
            </label>
            <input
              id="admin-passcode"
              type="password"
              autoFocus
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                setError("");
              }}
              placeholder="Nhập mật khẩu quản trị..."
              className="w-full min-h-11 rounded-xl border border-gray-300 px-4 py-2.5 text-sm text-dark focus:border-primary focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-11 rounded-xl bg-primary hover:bg-primary-hover text-white font-extrabold text-sm transition cursor-pointer disabled:opacity-60"
          >
            {loading ? "Đang kiểm tra..." : "Mở Bảng Quản Trị"}
          </button>
        </form>

        <p className="text-[11px] text-gray-400 mt-4">
          Sau khi đăng nhập một lần, trình duyệt điện thoại sẽ tự nhớ trong 30
          ngày để bạn mở xem nhanh mỗi sáng.
        </p>
      </div>
    </main>
  );
}

