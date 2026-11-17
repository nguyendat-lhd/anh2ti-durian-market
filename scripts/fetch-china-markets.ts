/**
 * Lấy giá sỉ sầu riêng THẬT tại 2 chợ đầu mối Trung Quốc qua API công khai mà chính
 * trang web của chợ đang dùng:
 *  - Chợ Gia Hưng (Chiết Giang): jxzgsgzs.com — tách riêng 金枕 (Monthong) / 干尧 (Ri6)
 *    theo xuất xứ Việt Nam / Thái Lan, giá bình quân 元/公斤 + sản lượng bán.
 *  - Chợ Giang Nam (Quảng Châu): jnmarket.net — chỉ công bố 1 dòng gộp
 *    "进口榴莲 泰国/越南" (min / bình quân / max 元/公斤).
 *
 * Bản tin ngày D dùng phiên giao dịch gần nhất ≤ D-1 (chợ công bố số liệu vào tối hôm trước),
 * biến động 3 ngày so với phiên gần nhất ≤ (phiên đó - 3 ngày).
 *
 * Cách dùng:
 *   npm run intel:china -- YYYY-MM-DD
 *   npm run intel:china -- YYYY-MM-DD --apply data/staging/report-YYYY-MM-DD.json
 * --apply sẽ thay chinaPrices, chinaArrivalScore/Summary, thaiCompetitionScore/Summary
 * và các citation `china_wholesale` / `competitor_th` trong file bản tin.
 */
import fs from "fs";
import path from "path";
import type { DailyIntelPayload } from "../src/lib/validation/report-schema";

type ChinaQuote = DailyIntelPayload["chinaPrices"][number];
type Citation = DailyIntelPayload["citations"][number];

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const JX_API = "http://jxzgsgzs.com/jia-xing-fruit-webapi";
const JX_PAGE = "http://jxzgsgzs.com/price.html";
const JX_NAME = "Chợ Trái Cây Gia Hưng – Chiết Giang (嘉兴水果市场)";
const JN_API = "https://www.jnmarket.net/api/dailypricelist";
const JN_PAGE = "https://www.jnmarket.net/fruitsvegetables/dailyprice/fruit";
const JN_NAME = "Chợ Đầu Mối Giang Nam – Quảng Châu (广州江南果菜批发市场)";

export interface JiaxingDurianRow {
  kind: string; // 榴莲（金枕） / 榴莲（干尧） / ...
  origin: string; // 越南 / 泰国 / 马来西亚
  avgCnyPerKg: number;
  volumeKg: number;
}
export interface JiaxingSession {
  stageId: number;
  date: string;
  rows: JiaxingDurianRow[];
}
export interface JiangnanRow {
  date: string;
  min: number;
  avg: number;
  max: number;
}

export interface ChinaMarketSnapshot {
  reportDate: string;
  fetchedAt: string;
  jiaxing: { session: JiaxingSession; base: JiaxingSession | null } | null;
  jiangnan: { session: JiangnanRow; base: JiangnanRow | null } | null;
  chinaPrices: ChinaQuote[];
  chinaArrivalScore: number;
  chinaArrivalSummary: string;
  thaiCompetitionScore: number;
  thaiCompetitionSummary: string;
  citations: Citation[];
  warnings: string[];
}

/** Server chợ TQ phản hồi chập chờn (1–30s) → timeout 40s, thử lại tối đa 3 lần. */
async function getJson<T>(url: string, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Referer: new URL(url).origin + "/" },
        signal: AbortSignal.timeout(40000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
      if (i < attempts) await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw lastErr;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const fmtTon = (kg: number) => `${fmt(r1(kg / 1000))} tấn`;
const ddmm = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** "Monthong Việt Nam giảm từ 42,2 xuống 36,7 NDT/kg" / "... đi ngang ở 36,7 NDT/kg" */
function describeMove(label: string, cur: number, base: number | null): string {
  if (base === null) return `${label} ${fmt(cur)} NDT/kg`;
  if (cur === base) return `${label} đi ngang ở ${fmt(cur)} NDT/kg`;
  return cur < base
    ? `${label} giảm từ ${fmt(base)} xuống ${fmt(cur)} NDT/kg`
    : `${label} tăng từ ${fmt(base)} lên ${fmt(cur)} NDT/kg`;
}

// ---------- Gia Hưng ----------
async function fetchJiaxingSessions(): Promise<{ id: number; date: string }[]> {
  const data = await getJson<{ data: { id: number; reportTimeStart: string }[] }>(
    `${JX_API}/stage?reportCycle=10&rawDataIsPublish=true&pageSize=40&orderBy=-reportTimeStart`
  );
  return data.data.map((s) => ({ id: s.id, date: s.reportTimeStart.slice(0, 10) }));
}

async function fetchJiaxingDurian(stageId: number): Promise<JiaxingDurianRow[]> {
  const rows: JiaxingDurianRow[] = [];
  for (let page = 1; page <= 5; page++) {
    const data = await getJson<{
      data: { kind: string; placeOfOrigin: string; price: number; totalSalesVolume: number }[];
    }>(
      `${JX_API}/importRawDataExpansion?stageId=${stageId}&parentStructId=1` +
        `&orderBy=-importStruct.sortNum%2Ccategory%2Ckind%2CplaceOfOrigin&pageNo=${page}`
    );
    if (!data.data?.length) break;
    for (const r of data.data) {
      if (r.kind?.includes("榴莲")) {
        rows.push({
          kind: r.kind,
          origin: r.placeOfOrigin,
          avgCnyPerKg: Number(r.price),
          volumeKg: Number(r.totalSalesVolume),
        });
      }
    }
    if (rows.length && !data.data.some((r) => r.kind?.includes("榴莲"))) break;
  }
  return rows;
}

function pickSession<T extends { date: string }>(items: T[], onOrBefore: string): T | null {
  return (
    items
      .filter((s) => s.date <= onOrBefore)
      .sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null
  );
}

// ---------- Giang Nam ----------
async function fetchJiangnanDurian(): Promise<JiangnanRow[]> {
  const data = await getJson<{
    rows: { productName: string; priceDate: string; minimumPrice: string; averagePrice: string; topPrice: string }[];
  }>(`${JN_API}?pageNum=1&pageSize=60&kind=2&productName=${encodeURIComponent("榴莲")}`);
  return data.rows
    .filter((r) => r.productName === "进口榴莲")
    .map((r) => ({
      date: r.priceDate,
      min: Number(r.minimumPrice),
      avg: Number(r.averagePrice),
      max: Number(r.topPrice),
    }));
}

const findRow = (s: JiaxingSession | null, kind: string, origin: string) =>
  s?.rows.find((r) => r.kind.includes(kind) && r.origin === origin) ?? null;

export async function fetchChinaMarkets(reportDate: string): Promise<ChinaMarketSnapshot> {
  const warnings: string[] = [];
  const targetSession = addDays(reportDate, -1);
  const chinaPrices: ChinaQuote[] = [];
  const citations: Citation[] = [];

  // ----- Gia Hưng -----
  let jiaxing: ChinaMarketSnapshot["jiaxing"] = null;
  try {
    const sessions = await fetchJiaxingSessions();
    const cur = pickSession(sessions, targetSession);
    if (!cur) throw new Error(`không có phiên nào ≤ ${targetSession}`);
    const baseMeta = pickSession(sessions, addDays(cur.date, -3));
    const session: JiaxingSession = { stageId: cur.id, date: cur.date, rows: await fetchJiaxingDurian(cur.id) };
    const base: JiaxingSession | null = baseMeta
      ? { stageId: baseMeta.id, date: baseMeta.date, rows: await fetchJiaxingDurian(baseMeta.id) }
      : null;
    if (cur.date !== targetSession) warnings.push(`Gia Hưng: chưa có phiên ${targetSession}, dùng phiên ${cur.date}.`);
    jiaxing = { session, base };

    const specs = [
      { kind: "金枕", origin: "越南", country: "VN" as const, variety: "monthong" as const, label: "Monthong Việt Nam" },
      { kind: "干尧", origin: "越南", country: "VN" as const, variety: "ri6" as const, label: "Ri6 Việt Nam" },
      { kind: "金枕", origin: "泰国", country: "TH" as const, variety: "monthong" as const, label: "Monthong Thái Lan" },
    ];
    for (const sp of specs) {
      const row = findRow(session, sp.kind, sp.origin);
      if (!row) {
        warnings.push(`Gia Hưng: phiên ${session.date} không có dòng ${sp.label}.`);
        continue;
      }
      const baseRow = findRow(base, sp.kind, sp.origin);
      const change = baseRow ? r2(row.avgCnyPerKg - baseRow.avgCnyPerKg) : 0;
      chinaPrices.push({
        marketCode: "jiaxing_zj",
        marketName: JX_NAME,
        originCountry: sp.country,
        variety: sp.variety,
        grade: "mixed",
        rawQuoteText: `${row.kind} ${row.origin} 均价 ${fmt(row.avgCnyPerKg)} 元/公斤 · 销量 ${row.volumeKg.toLocaleString("vi-VN")} 公斤 (phiên ${ddmm(session.date)})`,
        priceCnyPerKgMin: row.avgCnyPerKg,
        priceCnyPerKgAvg: row.avgCnyPerKg,
        priceCnyPerKgMax: row.avgCnyPerKg,
        change3dCnyPerKg: change,
        qualityAndMovementNote:
          `${describeMove(`Giá bình quân ${sp.label}`, row.avgCnyPerKg, baseRow?.avgCnyPerKg ?? null)}` +
          (baseRow ? ` (so với phiên ${ddmm(base!.date)})` : "") +
          `; lượng bán ${fmtTon(row.volumeKg)}/phiên` +
          (baseRow ? ` (trước đó ${fmtTon(baseRow.volumeKg)})` : "") +
          `. Chợ công bố giá bình quân, không tách loại A/B.`,
      });
    }

    const mt = findRow(session, "金枕", "越南");
    const ri = findRow(session, "干尧", "越南");
    const th = findRow(session, "金枕", "泰国");
    const fmtRow = (r: JiaxingDurianRow | null) => (r ? `${r.kind}${r.origin} ${r.avgCnyPerKg} 元/公斤 销量${r.volumeKg}公斤` : "");
    citations.push({
      sourceName: "Chỉ số Giá Trái Cây Gia Hưng (嘉兴水果指数) — Bảng giá hàng nhập khẩu",
      country: "CN",
      tier: 1,
      category: "china_wholesale",
      url: JX_PAGE,
      publishedDate: session.date,
      rawSnippet:
        `${session.date}期 进口: ${[mt, ri, th].map(fmtRow).filter(Boolean).join("; ")}.` +
        (base ? ` (${base.date}期: ${[findRow(base, "金枕", "越南"), findRow(base, "干尧", "越南"), findRow(base, "金枕", "泰国")].map((r) => (r ? `${r.kind}${r.origin} ${r.avgCnyPerKg}` : "")).filter(Boolean).join(", ")})` : ""),
      summaryVi:
        `Chợ Gia Hưng phiên ${ddmm(session.date)}: ` +
        [
          mt && `Monthong Việt Nam bình quân ${fmt(mt.avgCnyPerKg)} NDT/kg`,
          ri && `Ri6 Việt Nam ${fmt(ri.avgCnyPerKg)} NDT/kg`,
          th && `Monthong Thái Lan ${fmt(th.avgCnyPerKg)} NDT/kg`,
        ]
          .filter(Boolean)
          .join(", ") +
        ".",
    });
  } catch (err) {
    warnings.push(`Gia Hưng: lỗi lấy dữ liệu (${(err as Error).message}).`);
  }

  // ----- Giang Nam -----
  let jiangnan: ChinaMarketSnapshot["jiangnan"] = null;
  try {
    const rows = await fetchJiangnanDurian();
    const cur = pickSession(rows, targetSession);
    if (!cur) throw new Error(`không có phiên nào ≤ ${targetSession}`);
    const base = pickSession(rows, addDays(cur.date, -3));
    if (cur.date !== targetSession) warnings.push(`Giang Nam: chưa có phiên ${targetSession}, dùng phiên ${cur.date}.`);
    jiangnan = { session: cur, base };
    const change = base ? r2(cur.avg - base.avg) : 0;
    chinaPrices.push({
      marketCode: "jiangnan_gz",
      marketName: JN_NAME,
      originCountry: "VN",
      variety: "monthong",
      grade: "mixed",
      rawQuoteText: `进口榴莲 泰国/越南 ${fmt(cur.min)} – ${fmt(cur.max)} 元/公斤 (均价 ${fmt(cur.avg)}) (phiên ${ddmm(cur.date)})`,
      priceCnyPerKgMin: cur.min,
      priceCnyPerKgAvg: cur.avg,
      priceCnyPerKgMax: cur.max,
      change3dCnyPerKg: change,
      qualityAndMovementNote: `Chợ Giang Nam chỉ công bố một dòng gộp sầu riêng nhập khẩu Thái Lan/Việt Nam (không tách giống); bình quân ${fmt(cur.avg)} NDT/kg${base ? `, so với ${fmt(base.avg)} phiên ${ddmm(base.date)}` : ""}.`,
    });
    citations.push({
      sourceName: "Chợ Đầu Mối Rau Quả Giang Nam – Quảng Châu — Giá hằng ngày (每日价格)",
      country: "CN",
      tier: 1,
      category: "china_wholesale",
      url: JN_PAGE,
      publishedDate: cur.date,
      rawSnippet: `${cur.date} 进口榴莲 泰国/越南 最低 ${cur.min} / 平均 ${cur.avg} / 最高 ${cur.max} (纸箱).${base ? ` ${base.date}: ${base.min} / ${base.avg} / ${base.max}.` : ""}`,
      summaryVi: `Chợ Giang Nam công bố dòng gộp sầu riêng nhập khẩu Thái Lan/Việt Nam phiên ${ddmm(cur.date)}: ${fmt(cur.min)} – ${fmt(cur.max)} NDT/kg, bình quân ${fmt(cur.avg)} NDT/kg${base ? ` (phiên ${ddmm(base.date)}: ${fmt(base.avg)})` : ""}.`,
    });
  } catch (err) {
    warnings.push(`Giang Nam: lỗi lấy dữ liệu (${(err as Error).message}).`);
  }

  // ----- Tín hiệu tổng hợp -----
  const s = jiaxing?.session ?? null;
  const b = jiaxing?.base ?? null;
  const mt = findRow(s, "金枕", "越南");
  const mtBase = findRow(b, "金枕", "越南");
  const ri = findRow(s, "干尧", "越南");
  const riBase = findRow(b, "干尧", "越南");
  const th = findRow(s, "金枕", "泰国");
  const thBase = findRow(b, "金枕", "泰国");

  // Điểm "đầu ra chợ TQ" (-2..+1): theo % biến động giá Monthong VN 3 phiên (±10% ≈ ±0,5).
  const mtPct = mt && mtBase ? (mt.avgCnyPerKg - mtBase.avgCnyPerKg) / mtBase.avgCnyPerKg : 0;
  const chinaArrivalScore = r2(clamp(mtPct * 5, -1, 1));
  // Điểm cạnh tranh Thái (-2..+1): hàng Thái càng đắt so với hàng Việt & càng ít hàng thì càng thuận lợi cho hàng Việt.
  const thPremium = th && mt ? (th.avgCnyPerKg - mt.avgCnyPerKg) / mt.avgCnyPerKg : 0;
  const thaiCompetitionScore = r2(clamp(thPremium * 0.6, -1, 1));

  const moveTxt = (cur: JiaxingDurianRow | null, base: JiaxingDurianRow | null, label: string) =>
    cur ? describeMove(label, cur.avgCnyPerKg, base?.avgCnyPerKg ?? null) : "";
  const parts: string[] = [];
  if (s) {
    const moves = [moveTxt(mt, mtBase, "Monthong Việt Nam"), moveTxt(ri, riBase, "Ri6")].filter(Boolean).join(" và ");
    parts.push(
      `Tại chợ Gia Hưng (Chiết Giang) phiên ${ddmm(s.date)}${b ? `, so với phiên ${ddmm(b.date)}` : ""}: ${moves}` +
        (mt ? `; lượng Monthong Việt về chợ ${fmtTon(mt.volumeKg)}/phiên${mtBase ? ` (trước đó ${fmtTon(mtBase.volumeKg)})` : ""}.` : ".")
    );
  }
  if (jiangnan) {
    const { session: cur, base } = jiangnan;
    parts.push(
      `Chợ Giang Nam (Quảng Châu) ghi nhận dòng sầu riêng nhập khẩu Thái/Việt bình quân ${fmt(cur.avg)} NDT/kg (${fmt(cur.min)} – ${fmt(cur.max)})${base ? `, so với ${fmt(base.avg)} phiên ${ddmm(base.date)}` : ""}.`
    );
  }
  const chinaArrivalSummary = parts.join(" ") || "Chưa lấy được số liệu công khai từ chợ đầu mối Trung Quốc.";
  const thaiCompetitionSummary = th
    ? `Monthong Thái Lan tại chợ Gia Hưng bình quân ${fmt(th.avgCnyPerKg)} NDT/kg${mt ? `, cao hơn hàng Việt ${fmt(r1(th.avgCnyPerKg - mt.avgCnyPerKg))} NDT/kg` : ""}; lượng bán ${fmtTon(th.volumeKg)}/phiên${thBase ? ` (phiên ${ddmm(b!.date)}: ${fmtTon(thBase.volumeKg)})` : ""}.`
    : "Chợ Gia Hưng không ghi nhận giao dịch Monthong Thái Lan trong phiên gần nhất.";

  return {
    reportDate,
    fetchedAt: new Date().toISOString(),
    jiaxing,
    jiangnan,
    chinaPrices,
    chinaArrivalScore,
    chinaArrivalSummary,
    thaiCompetitionScore,
    thaiCompetitionSummary,
    citations,
    warnings,
  };
}

export function applyChinaSnapshotToReport(report: DailyIntelPayload, snap: ChinaMarketSnapshot): DailyIntelPayload {
  if (snap.chinaPrices.length < 2) {
    throw new Error("Không đủ dữ liệu chợ TQ (cần ≥ 2 dòng) — không ghi đè bản tin.");
  }
  const keptCitations = report.citations.filter(
    (c) => c.category !== "china_wholesale" && c.category !== "competitor_th"
  );
  return {
    ...report,
    chinaPrices: snap.chinaPrices,
    chinaArrivalScore: snap.chinaArrivalScore,
    chinaArrivalSummary: snap.chinaArrivalSummary,
    thaiCompetitionScore: snap.thaiCompetitionScore,
    thaiCompetitionSummary: snap.thaiCompetitionSummary,
    citations: [...snap.citations, ...keptCitations],
  };
}

async function cli() {
  const args = process.argv.slice(2);
  const reportDate = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a)) ?? new Date().toISOString().slice(0, 10);
  const applyIdx = args.indexOf("--apply");
  const applyPath = applyIdx >= 0 ? args[applyIdx + 1] : null;

  console.log(`🇨🇳 Đang lấy giá sầu riêng chợ Gia Hưng & Giang Nam cho bản tin ${reportDate} (phiên ≤ ${addDays(reportDate, -1)})...`);
  const snap = await fetchChinaMarkets(reportDate);

  const outPath = path.join(process.cwd(), "data", "staging", `china-${reportDate}.json`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(snap, null, 2) + "\n");

  for (const q of snap.chinaPrices) {
    console.log(
      `   • ${q.marketCode.padEnd(11)} ${q.originCountry} ${q.variety.padEnd(8)} | TB ${String(q.priceCnyPerKgAvg).padStart(6)} NDT/kg | 3N ${q.change3dCnyPerKg >= 0 ? "+" : ""}${q.change3dCnyPerKg}`
    );
  }
  console.log(`   • chinaArrivalScore ${snap.chinaArrivalScore} | thaiCompetitionScore ${snap.thaiCompetitionScore}`);
  for (const w of snap.warnings) console.warn(`⚠️  ${w}`);
  console.log(`✅ Đã lưu: ${outPath}`);

  if (applyPath) {
    const abs = path.resolve(process.cwd(), applyPath);
    const report = JSON.parse(fs.readFileSync(abs, "utf-8")) as DailyIntelPayload;
    const updated = applyChinaSnapshotToReport(report, snap);
    fs.writeFileSync(abs, JSON.stringify(updated, null, 2) + "\n");
    console.log(`✅ Đã cập nhật phần chợ Trung Quốc trong ${applyPath}`);
  }
}

if (process.argv[1] && process.argv[1].includes("fetch-china-markets")) {
  cli().catch((err) => {
    console.error("❌", err);
    process.exit(1);
  });
}
