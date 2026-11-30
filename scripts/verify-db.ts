import { count, desc, eq } from "drizzle-orm";
import { getDb } from "../src/db";
import {
  chinaMarketPrices,
  citations,
  dailyReports,
  districtWeatherDaily,
  localSupplyOutlooks,
  priceForecasts,
  priceObservations,
  regionalPricesVn,
} from "../src/db/schema";

async function main() {
  const db = getDb();
  const reports = await db
    .select()
    .from(dailyReports)
    .orderBy(desc(dailyReports.reportDate));

  if (reports.length === 0) {
    console.error("❌ Chưa có bản tin nào trong data/durian.sqlite");
    process.exit(1);
  }

  const latest = reports[0];
  const [cnRows, vnRows, fcRows, wtRows, spRows, citRows, obsRows] = await Promise.all([
    db
      .select()
      .from(chinaMarketPrices)
      .where(eq(chinaMarketPrices.reportDate, latest.reportDate)),
    db
      .select()
      .from(regionalPricesVn)
      .where(eq(regionalPricesVn.reportDate, latest.reportDate)),
    db
      .select()
      .from(priceForecasts)
      .where(eq(priceForecasts.reportDate, latest.reportDate)),
    db
      .select()
      .from(districtWeatherDaily)
      .where(eq(districtWeatherDaily.reportDate, latest.reportDate)),
    db
      .select()
      .from(localSupplyOutlooks)
      .where(eq(localSupplyOutlooks.reportDate, latest.reportDate)),
    db
      .select()
      .from(citations)
      .where(eq(citations.reportDate, latest.reportDate)),
    db
      .select({ n: count() })
      .from(priceObservations)
      .where(eq(priceObservations.reportDate, latest.reportDate)),
  ]);

  console.log(`📊 KIỂM TRA BẢN TIN MỚI NHẤT TRONG SQLITE (${latest.reportDate})`);
  console.log(`   • Tổng số ngày lịch sử trong DB: ${reports.length} bản tin`);
  console.log(`   • Tỷ giá: 1 CNY = ${latest.cnyVndRate.toLocaleString("vi-VN")} VNĐ`);
  console.log(`   • Giá chợ đầu mối Trung Quốc: ${cnRows.length} dòng`);
  console.log(`   • Giá kho & Hòa vốn 3 vùng VN: ${vnRows.length} dòng`);
  console.log(`   • Khung dự báo 3-5-7 ngày: ${fcRows.length} dòng`);
  console.log(`   • Thời tiết cấp huyện (18 huyện + 2 chợ TQ): ${wtRows.length} dòng`);
  console.log(`   • Dự báo nguồn cung địa phương (Optional): ${spRows.length} dòng`);
  console.log(`   • Dẫn chứng nguồn gốc (Citations): ${citRows.length} nguồn`);
  console.log(`   • Quan sát giá (price_observations): ${obsRows[0]?.n ?? 0} dòng`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

