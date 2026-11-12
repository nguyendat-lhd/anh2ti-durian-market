import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import Script from "next/script";
import { GA_MEASUREMENT_ID } from "@/lib/analytics";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["vietnamese"],
  weight: ["300", "400", "500", "700", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://thitruongsaurieng.anh2ti.com"),
  title: "Giá Sầu Riêng Hôm Nay & Dự Báo 3–7 Ngày | Anh 2 Tí",
  description:
    "Cập nhật giá sầu riêng Thái (Monthong), Ri6 hàng ngày tại Miền Tây, Miền Đông, Tây Nguyên; khung giá ước tính tại vườn (8/2, 7/3) và xu hướng 3–7 ngày.",
  openGraph: {
    title: "Giá Sầu Riêng Hôm Nay & Dự Báo 3–7 Ngày | Anh 2 Tí",
    description:
      "Bảng giá thu mua tại kho, khung giá tham khảo tại vườn (8/2, 7/3) và xu hướng thị trường cập nhật mỗi sáng.",
    siteName: "Anh 2 Tí — Giá Sầu Riêng",
    locale: "vi_VN",
    type: "website",
    images: ["/logo-anh2ti.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${roboto.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col bg-cream text-gray-800 selection:bg-primary selection:text-white">
        {children}
      </body>

      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}', {
            cookie_domain: 'auto'
          });
        `}
      </Script>
    </html>
  );
}

