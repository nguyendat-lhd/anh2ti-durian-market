/**
 * Lấy bảng giá thu mua sầu riêng trong nước (ĐBSCL, Đắk Lắk, Gia Lai, Lâm Đồng)
 * từ banggianongsan.com (cùng bộ dữ liệu với giasaurieng.biz; bài "Giá sầu riêng hôm nay"
 * của Thương Trường cũng dùng lại các con số này). Trang cập nhật khoảng 08:30 sáng.
 *
 * Kết quả lưu ra data/staging/vn-prices-YYYY-MM-DD.json để đối chiếu khi viết bản tin.
 * Script KHÔNG tự ghi vào report: người/agent biên tập vẫn phải đối chiếu thêm ít nhất 1 nguồn
 * độc lập (vd. Doanh nghiệp & Hội nhập) và giữ quy tắc liên tục chuỗi giá (Tây Nguyên neo Lâm Đồng).
 *
 * Cách dùng: npm run intel:vn -- YYYY-MM-DD
 */
import fs from "fs";
import path from "path";

const URL_BGNS = "https://banggianongsan.com/bang-gia-sau-rieng/";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export interface VnPriceRow {
  name: string; // vd "Sầu Thái loại A – ĐBSCL"
  area: string | null; // ĐBSCL / Đắk Lắk / Gia Lai / Lâm Đồng / null
  min: number;
  max: number;
  prevText: string | null; // "95.000 - 99.000"
  changeText: string | null; // "▼ -1.000 đ" / "Không đổi"
}

export interface VnPriceSnapshot {
  reportDate: string;
  sourceUrl: string;
  sourceUpdatedAt: string | null;
  isSameDay: boolean;
  rows: VnPriceRow[];
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const AREAS = ["ĐBSCL", "Đắk Lắk", "Gia Lai", "Lâm Đồng", "Đồng Nai", "Tây Ninh"];

export async function fetchVnPrices(reportDate: string): Promise<VnPriceSnapshot> {
  const res = await fetch(URL_BGNS, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${URL_BGNS}`);
  const html = await res.text();

  // 1. Giá mới: lấy từ khối JSON-LD Dataset (ổn định hơn bảng HTML)
  let sourceUpdatedAt: string | null = null;
  const current = new Map<string, { min: number; max: number }>();
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let data: unknown;
    try {
      data = JSON.parse(m[1]);
    } catch {
      continue;
    }
    const nodes = (Array.isArray(data) ? data : [data]).flatMap((d) =>
      d && typeof d === "object" && "@graph" in d ? (d as { "@graph": unknown[] })["@graph"] : [d]
    ) as Record<string, unknown>[];
    for (const node of nodes) {
      if (node?.["@type"] !== "Dataset" || !Array.isArray(node.variableMeasured)) continue;
      sourceUpdatedAt = (node.dateModified as string) ?? sourceUpdatedAt;
      for (const v of node.variableMeasured as Record<string, unknown>[]) {
        const name = String(v.name ?? "").replace(/\s*\(đồng\/kg\)\s*$/, "").trim();
        const min = Number(v.minValue ?? v.value);
        const max = Number(v.maxValue ?? v.value);
        if (name && min > 0) current.set(name, { min, max });
      }
    }
  }

  // 2. Giá cũ + mức thay đổi: lấy từ bảng HTML (Tên | Giá cũ | Giá mới | Thay đổi)
  const prev = new Map<string, { prevText: string; changeText: string }>();
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => decode(c[1]));
    if (cells.length < 4) continue;
    const name = cells[0].replace(/\s*\(đồng\/kg\)\s*$/, "").trim();
    if (current.has(name)) prev.set(name, { prevText: cells[1], changeText: cells[3] });
  }

  const rows: VnPriceRow[] = [...current.entries()].map(([name, v]) => ({
    name,
    area: AREAS.find((a) => name.includes(a)) ?? null,
    min: v.min,
    max: v.max,
    prevText: prev.get(name)?.prevText ?? null,
    changeText: prev.get(name)?.changeText ?? null,
  }));

  return {
    reportDate,
    sourceUrl: URL_BGNS,
    sourceUpdatedAt,
    isSameDay: sourceUpdatedAt?.slice(0, 10) === reportDate,
    rows,
  };
}

async function cli() {
  const reportDate =
    process.argv.slice(2).find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? new Date().toISOString().slice(0, 10);
  console.log(`🇻🇳 Đang lấy bảng giá sầu riêng trong nước (${URL_BGNS}) cho ngày ${reportDate}...`);
  const snap = await fetchVnPrices(reportDate);
  if (!snap.rows.length) throw new Error("Không đọc được dòng giá nào — cấu trúc trang có thể đã thay đổi.");

  const outPath = path.join(process.cwd(), "data", "staging", `vn-prices-${reportDate}.json`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(snap, null, 2) + "\n");

  const vnd = (n: number) => n.toLocaleString("vi-VN");
  for (const r of snap.rows) {
    const range = r.min === r.max ? vnd(r.min) : `${vnd(r.min)} – ${vnd(r.max)}`;
    console.log(`   • ${r.name.padEnd(44)} ${range.padStart(17)}  | trước ${r.prevText ?? "?"} | ${r.changeText ?? ""}`);
  }
  if (!snap.isSameDay) {
    console.warn(`⚠️  Bảng giá đang ghi cập nhật lúc ${snap.sourceUpdatedAt ?? "?"} — CHƯA phải ngày ${reportDate} (trang thường cập nhật ~08:30).`);
  }
  console.log(`✅ Đã lưu ${snap.rows.length} dòng vào: ${outPath}`);
}

if (process.argv[1] && process.argv[1].includes("fetch-vn-prices")) {
  cli().catch((err) => {
    console.error("❌", err);
    process.exit(1);
  });
}
