import fs from "fs";
import path from "path";
import { GROWING_DISTRICTS_SEED } from "../src/db/constants";

export interface FetchedDistrictWeather {
  districtCode: string;
  name: string;
  province: string;
  region: string;
  rainPast3dMm: number;
  rainPast7dMm: number;
  rainNext5dMm: number;
  heavyRainDaysNext5d: number;
  avgHumidityPct: number;
  tempMinC: number;
  tempMaxC: number;
  weatherSummary: string;
}

export interface FundamentalsSnapshot {
  reportDate: string;
  fetchedAt: string;
  cnyVndRate: number;
  fxSourceUrl: string;
  weatherSourceUrl: string;
  districts: FetchedDistrictWeather[];
}

function summarizeWeather(
  rainPast3d: number,
  rainNext5d: number,
  heavyDays: number
): string {
  if (rainNext5d >= 70 || heavyDays >= 2) {
    return `Dự báo mưa lớn diện rộng (${rainNext5d.toFixed(0)}mm/5N, ${heavyDays} ngày mưa to)`;
  }
  if (rainNext5d >= 30) {
    return `Có mưa rào rải rác (${rainNext5d.toFixed(0)}mm/5N)`;
  }
  if (rainPast3d >= 40) {
    return `Vừa trải qua đợt mưa (${rainPast3d.toFixed(0)}mm/3N qua), 5N tới giảm mưa`;
  }
  return `Thời tiết khô ráo, nắng thuận lợi (${rainNext5d.toFixed(0)}mm/5N)`;
}

async function fetchLiveExchangeRate(): Promise<{ rate: number; sourceUrl: string }> {
  const url = "https://open.er-api.com/v6/latest/CNY";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: Record<string, number> };
    const vnd = data.rates?.VND;
    if (vnd && vnd > 2500 && vnd < 5000) {
      return { rate: Math.round(vnd), sourceUrl: url };
    }
  } catch (err) {
    console.warn("⚠️ Không lấy được API tỷ giá trực tiếp, dùng mốc tham chiếu 3550:", err);
  }
  return { rate: 3550, sourceUrl: url };
}

async function fetchOpenMeteoGrid(): Promise<{
  weather: FetchedDistrictWeather[];
  sourceUrl: string;
}> {
  const lats = GROWING_DISTRICTS_SEED.map((d) => d.lat).join(",");
  const lons = GROWING_DISTRICTS_SEED.map((d) => d.lon).join(",");

  const apiUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lats}&longitude=${lons}` +
    `&past_days=7&forecast_days=5` +
    `&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean` +
    `&timezone=Asia%2FHo_Chi_Minh`;

  const res = await fetch(apiUrl, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo trả về lỗi HTTP ${res.status}`);
  }

  const rawPayload = await res.json();
  const items: Array<{
    daily: {
      time: string[];
      precipitation_sum: Array<number | null>;
      temperature_2m_max: Array<number | null>;
      temperature_2m_min: Array<number | null>;
      relative_humidity_2m_mean?: Array<number | null>;
    };
  }> = Array.isArray(rawPayload) ? rawPayload : [rawPayload];

  const weather: FetchedDistrictWeather[] = GROWING_DISTRICTS_SEED.map(
    (dist, idx) => {
      const d = items[idx]?.daily;
      // Với past_days=7 & forecast_days=5 -> mảng gồm 12 ngày: [0..6] là 7 ngày qua, [7..11] là hôm nay + 4 ngày tới
      const precip = (d?.precipitation_sum ?? []).map((v) => v ?? 0);
      const tMaxArr = (d?.temperature_2m_max ?? []).filter(
        (v): v is number => v !== null
      );
      const tMinArr = (d?.temperature_2m_min ?? []).filter(
        (v): v is number => v !== null
      );
      const humArr = (d?.relative_humidity_2m_mean ?? []).filter(
        (v): v is number => v !== null
      );

      const past7Slice = precip.slice(0, 7);
      const past3Slice = precip.slice(4, 7);
      const next5Slice = precip.slice(7, 12);

      const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
      const rainPast7dMm = Number(sum(past7Slice).toFixed(1));
      const rainPast3dMm = Number(sum(past3Slice).toFixed(1));
      const rainNext5dMm = Number(sum(next5Slice).toFixed(1));
      const heavyRainDaysNext5d = next5Slice.filter((mm) => mm >= 20).length;

      const futureHumSlice = humArr.slice(7, 12);
      const avgHumidityPct =
        futureHumSlice.length > 0
          ? Number(
              (sum(futureHumSlice) / futureHumSlice.length).toFixed(0)
            )
          : 78;

      const futureMin = tMinArr.slice(7, 12);
      const futureMax = tMaxArr.slice(7, 12);
      const tempMinC =
        futureMin.length > 0
          ? Number(Math.min(...futureMin).toFixed(1))
          : 22.0;
      const tempMaxC =
        futureMax.length > 0
          ? Number(Math.max(...futureMax).toFixed(1))
          : 32.0;

      return {
        districtCode: dist.code,
        name: dist.name,
        province: dist.province,
        region: dist.region,
        rainPast3dMm,
        rainPast7dMm,
        rainNext5dMm,
        heavyRainDaysNext5d,
        avgHumidityPct,
        tempMinC,
        tempMaxC,
        weatherSummary: summarizeWeather(
          rainPast3dMm,
          rainNext5dMm,
          heavyRainDaysNext5d
        ),
      };
    }
  );

  return {
    weather,
    sourceUrl: "https://open-meteo.com/en/docs",
  };
}

async function main() {
  const dateArg =
    process.argv[2] ??
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

  console.log(`🌤️  Đang quét dữ liệu Thời tiết 18 Huyện + 2 Chợ TQ & Tỷ giá CNY/VND cho ngày ${dateArg}...`);

  const [{ rate, sourceUrl: fxSourceUrl }, { weather, sourceUrl: weatherSourceUrl }] =
    await Promise.all([fetchLiveExchangeRate(), fetchOpenMeteoGrid()]);

  const snapshot: FundamentalsSnapshot = {
    reportDate: dateArg,
    fetchedAt: new Date().toISOString(),
    cnyVndRate: rate,
    fxSourceUrl,
    weatherSourceUrl,
    districts: weather,
  };

  const stagingDir = path.join(process.cwd(), "data", "staging");
  if (!fs.existsSync(stagingDir)) {
    fs.mkdirSync(stagingDir, { recursive: true });
  }
  const outPath = path.join(stagingDir, `fundamentals-${dateArg}.json`);
  fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), "utf-8");

  console.log(`✅ Tỷ giá tham chiếu: 1 CNY = ${rate.toLocaleString("vi-VN")} VNĐ`);
  console.log(`✅ Đã lưu dữ liệu 20 tọa độ vào: ${outPath}`);
  for (const w of weather.filter((d) => d.region !== "china_hub")) {
    console.log(
      `   • [${w.region.padEnd(10)}] ${w.name.padEnd(24)} | Mưa 3N qua: ${String(w.rainPast3dMm).padStart(5)}mm | Dự báo 5N: ${String(w.rainNext5dMm).padStart(5)}mm | ${w.weatherSummary}`
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("❌ Lỗi lấy dữ liệu cơ sở:", err);
    process.exit(1);
  });
}

