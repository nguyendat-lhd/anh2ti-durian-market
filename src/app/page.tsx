import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MarketDashboard } from "@/components/market/MarketDashboard";
import { getLatestMarketDashboardData } from "@/lib/queries";

export default async function HomePage() {
  const data = await getLatestMarketDashboardData();

  if (!data) {
    return (
      <>
        <Header solid />
        <main className="flex-1 container mx-auto px-6 py-36 text-center">
          <h1 className="text-2xl font-bold text-dark">
            Chưa có dữ liệu bản tin trong cơ sở dữ liệu
          </h1>
          <p className="text-gray-600 mt-2">
            Chạy lệnh <code className="bg-white px-2 py-1 rounded">npm run intel:ingest</code> dưới máy local để xuất bản bản tin đầu tiên.
          </p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <MarketDashboard data={data} />
      <Footer />
    </>
  );
}

