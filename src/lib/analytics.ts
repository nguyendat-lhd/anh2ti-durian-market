export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-77G7KKH5EE";

type GtagEventParams = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    gtag?: (
      command: "config" | "event" | "js",
      targetOrEventName: string | Date,
      params?: GtagEventParams
    ) => void;
    dataLayer?: unknown[];
  }
}

/**
 * Gửi sự kiện ẩn danh lên Google Analytics 4 (Tuyệt đối KHÔNG gửi SĐT / Email / PII).
 */
export function trackGaEvent(eventName: string, params?: GtagEventParams) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  try {
    window.gtag("event", eventName, params);
  } catch {
    // Không ảnh hưởng luồng chính nếu trình duyệt bật chặn quảng cáo
  }
}
