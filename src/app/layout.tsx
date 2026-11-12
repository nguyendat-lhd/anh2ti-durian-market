import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["vietnamese"],
  weight: ["300", "400", "500", "700", "900"],
});

export const metadata: Metadata = {
  title: "Anh 2 Tí — Hệ Thống Dự Báo & Đối Chiếu Giá Sầu Riêng Việt Nam",
  description:
    "Dữ liệu khách quan có dẫn chứng nguồn từ chợ đầu mối Trung Quốc đến 3 vùng trồng Việt Nam (Monthong & Ri6), mô hình định giá ngược Netback và khung dự báo 3–7 ngày.",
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
    </html>
  );
}

