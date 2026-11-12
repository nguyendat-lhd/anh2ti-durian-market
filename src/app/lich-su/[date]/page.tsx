import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MarketDashboard } from "@/components/market/MarketDashboard";
import { getAllReportDates, getMarketDashboardData } from "@/lib/queries";

interface ArchiveDatePageProps {
  params: Promise<{ date: string }>;
}

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export async function generateStaticParams() {
  const dates = await getAllReportDates();
  return dates.map((date) => ({ date }));
}

export async function generateMetadata({
  params,
}: ArchiveDatePageProps): Promise<Metadata> {
  const { date } = await params;
  const formatted = formatDateVi(date);
  return {
    title: `Bản Tin Giá & Dự Báo Sầu Riêng Ngày ${formatted} | Anh 2 Tí`,
    description: `Lưu trữ mặt bằng giá thu mua sầu riêng Thái (Monthong), Ri6 tại 3 vùng và khung dự báo 3–5–7 ngày công bố ngày ${formatted}.`,
  };
}

export default async function ArchiveDatePage({
  params,
}: ArchiveDatePageProps) {
  const { date } = await params;
  const data = await getMarketDashboardData(date);

  if (!data) {
    notFound();
  }

  return (
    <>
      <Header />
      <MarketDashboard data={data} isArchiveView />
      <Footer />
    </>
  );
}

