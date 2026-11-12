import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HistoryArchiveView } from "@/components/history/HistoryArchiveView";
import { getMarketHistoryData } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Lịch Sử Giá & Đối Chiếu Dự Báo Sầu Riêng | Anh 2 Tí",
  description:
    "Kho lưu trữ bản tin giá sầu riêng hàng ngày tại Miền Tây, Miền Đông, Tây Nguyên và bảng đối chiếu khách quan giữa khung dự báo cũ với giá thực tế.",
};

export default async function HistoryPage() {
  const historyData = await getMarketHistoryData();

  if (!historyData) {
    return (
      <>
        <Header />
        <main className="flex-1 container mx-auto px-6 py-36 text-center">
          <h1 className="text-2xl font-bold text-dark">
            Chưa có dữ liệu lịch sử bản tin
          </h1>
          <p className="text-gray-600 mt-2">
            Hãy xuất bản bản tin đầu tiên bằng lệnh{" "}
            <code className="bg-white px-2 py-1 rounded">
              npm run intel:ingest
            </code>{" "}
            để bắt đầu lưu trữ lịch sử.
          </p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <HistoryArchiveView
        latestDate={historyData.latestDate}
        dailySummaries={historyData.dailySummaries}
        priceSeries={historyData.priceSeries}
        forecastComparisons={historyData.forecastComparisons}
      />
      <Footer />
    </>
  );
}

