// Agent thu thập giá sầu riêng mỗi ngày bằng Claude API + web search.
// Chạy: ANTHROPIC_API_KEY=... node scripts/fetch-prices.mjs
import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs/promises";

const DATA_DIR = "public/data";
const client = new Anthropic();
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

const prompt = `Hôm nay là ${today} (giờ Việt Nam).
Nhiệm vụ: tìm GIÁ SẦU RIÊNG THU MUA TẠI VƯỜN mới nhất ở Việt Nam.
- Khu vực: Miền Tây (Đồng Tháp, Tiền Giang, Bến Tre, Vĩnh Long, Cần Thơ, Hậu Giang), Đông Nam Bộ (Đồng Nai, Bình Phước), Tây Nguyên (Đắk Lắk, Đắk Nông, Lâm Đồng, Gia Lai).
- Giống: Ri6, Monthong (Thái), Musang King, Black Thorn. Ghi loại A/B/C nếu nguồn có.
- Chỉ dùng nguồn đăng trong 3 ngày gần nhất (báo, trang nông nghiệp, trang giá nông sản). Ưu tiên nhiều nguồn khác nhau.
- Không bịa số. Nếu không tìm thấy giá cho một giống/khu vực thì bỏ qua.
- Giá tính bằng VND/kg, số nguyên (ví dụ 85000).

Trả lời DUY NHẤT một khối JSON hợp lệ, không thêm chữ nào khác, theo schema:
{
  "date": "${today}",
  "items": [
    {"region": "Miền Tây|Đông Nam Bộ|Tây Nguyên", "province": "", "variety": "Ri6|Monthong|Musang King|Black Thorn", "grade": "A|B|C|", "price_min": 0, "price_max": 0, "source_name": "", "source_url": "", "published": "YYYY-MM-DD"}
  ],
  "summary": "2-3 câu tiếng Việt về xu hướng giá hôm nay so với mấy ngày trước"
}`;

function extractJson(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("Không tìm thấy JSON trong câu trả lời");
  return JSON.parse(text.slice(start, end + 1));
}

function clean(data) {
  const items = (data.items || [])
    .map((it) => ({
      ...it,
      price_min: Math.round(Number(it.price_min) || 0),
      price_max: Math.round(Number(it.price_max || it.price_min) || 0),
    }))
    // loại giá vô lý (< 10.000 hoặc > 1.000.000 đ/kg)
    .filter((it) => it.price_min >= 10000 && it.price_max <= 1000000 && it.variety);
  return { date: today, updated_at: new Date().toISOString(), items, summary: data.summary || "" };
}

async function runAgent() {
  const res = await client.messages.create({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 8000,
    tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 10 }],
    messages: [{ role: "user", content: prompt }],
  });
  // Nhật ký để review: agent đã search gì, đọc nguồn nào
  const trace = [];
  for (const b of res.content) {
    if (b.type === "server_tool_use") {
      console.log(`🔎 search: ${b.input?.query}`);
      trace.push({ search: b.input?.query });
    } else if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      const urls = b.content.map((r) => r.url).filter(Boolean);
      urls.forEach((u) => console.log(`   ↳ ${u}`));
      trace.push({ results: urls });
    }
  }
  console.log(`Tokens: in=${res.usage?.input_tokens} out=${res.usage?.output_tokens}`);
  await fs.mkdir("agent-logs", { recursive: true });
  await fs.writeFile(`agent-logs/${today}.json`, JSON.stringify({ model: res.model, usage: res.usage, trace }, null, 2));

  const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return clean(extractJson(text));
}

let data;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    data = await runAgent();
    if (data.items.length) break;
    console.warn(`Lần ${attempt}: không có dòng giá nào, thử lại...`);
  } catch (err) {
    console.warn(`Lần ${attempt} lỗi: ${err.message}`);
  }
}
if (!data?.items?.length) {
  console.error("Thất bại: không lấy được dữ liệu giá hôm nay.");
  process.exit(1);
}

await fs.mkdir(`${DATA_DIR}/prices`, { recursive: true });
await fs.writeFile(`${DATA_DIR}/prices/${today}.json`, JSON.stringify(data, null, 2));
await fs.writeFile(`${DATA_DIR}/latest.json`, JSON.stringify(data, null, 2));

// history.json: mỗi ngày 1 bản ghi, giữ 365 ngày gần nhất
let history = [];
try { history = JSON.parse(await fs.readFile(`${DATA_DIR}/history.json`, "utf8")); } catch {}
history = history.filter((h) => h.date !== today);
history.push({ date: today, items: data.items.map(({ region, province, variety, grade, price_min, price_max }) => ({ region, province, variety, grade, price_min, price_max })) });
history.sort((a, b) => a.date.localeCompare(b.date));
await fs.writeFile(`${DATA_DIR}/history.json`, JSON.stringify(history.slice(-365), null, 2));

console.log(`OK ${today}: ${data.items.length} dòng giá`);
