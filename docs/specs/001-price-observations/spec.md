# Spec 001 — Bảng `price_observations` và xoá dữ liệu cũ để làm lại từ đầu

- **Trạng thái:** Xong (01/12/2026) — còn 3 câu hỏi mở bên dưới, không chặn spec này
- **PRD liên quan:** `docs/06-prd.md` mục 3 (nguồn, họ nguồn), mục 8 (bảng mới `price_observations`), mục 9 (dòng 1); luật 2 trong `CLAUDE.md`.
- **Phụ thuộc:** không. Các spec sau sẽ dùng bảng này: script ghi observation + `fetcher.ts` (002), agent đọc báo (003), `consolidate` (004), nhãn tin cậy trên web (005), `daily.ts` (006).

> **Quyết định của người dùng (30/11/2026):** không chuyển dữ liệu 12–17/11 sang bảng mới. Xoá toàn bộ dữ liệu bản tin cũ và làm lại hoàn toàn theo cách mới. Mọi con số từ nay đều do pipeline mới ghi vào, có câu gốc đã kiểm. Đây là ngoại lệ một lần được người dùng duyệt cho luật "không sửa `data/durian.sqlite` / `data/staging/*.json` của ngày đã đăng"; việc xoá làm bằng script (không sửa tay) và nằm trong một commit riêng, lấy lại được từ git.

## 1. Mục tiêu

Có một chỗ lưu **từng con số giá** thu được từ từng nguồn (kèm câu gốc, URL, cách lấy, trạng thái dùng/loại) để `consolidate` có đầu vào và web có thể hiện "ô này lấy từ nguồn nào". Đồng thời dọn sạch dữ liệu bản tin cũ (do agent cũ tổng hợp, không có câu gốc đã kiểm), để DB chỉ chứa số đi qua quy trình mới.

## 2. User story

- Là người vận hành, tôi muốn mỗi con số giá được lưu thành một dòng có câu gốc và link, để truy được "số này ở đâu ra".
- Là người vận hành, tôi muốn DB không còn số nào chưa qua kiểm câu gốc, để không lẫn số cũ với số mới khi tính nhãn tin cậy.
- Là người viết `consolidate` (spec 004), tôi muốn đọc mọi observation của ngày D qua một hàm.

## 3. Tiêu chí chấp nhận

Nguồn sự thật để test là `acceptance.feature` cùng thư mục (Gherkin tiếng Việt, viết lại 01/12/2026 cho khớp bản spec đã duyệt; step definitions ở `src/db/price-observations.feature.test.ts`). Phần dưới giữ nguyên văn bản đã duyệt để đối chiếu.

### Bảng và schema

- **AC1** — Cho DB trống, khi chạy `npm run db:init`, thì DB có bảng `price_observations` với đúng các cột ở mục 5, có index trên `report_date` và ràng buộc unique ở mục 5. Chạy `db:init` lần 2 trên DB đã có observation thì không lỗi và số dòng trước = sau.
- **AC2** — Cho DB có sẵn 9 bảng cũ, khi chạy `npm run db:init`, thì 9 bảng cũ không bị đổi cấu trúc và có thêm bảng `price_observations`.

### Kiểm hợp lệ trước khi ghi (zod, hàm thuần)

- **AC3** — Cho observation hợp lệ (`reportDate: "2026-12-01"`, `source: "thuongtruong"`, `region: "tay_nguyen"`, `province: "Đắk Lắk"`, `variety: "monthong"`, `grade: "A"`, `priceBasis: "warehouse"`, `priceMinVnd: 86000`, `priceMaxVnd: 86000`, `quoteText: "Đắk Lắk: Thái A 86.000 đồng/kg"`, `sourceUrl: "https://thuongtruong.com.vn/news/abc.html"`, `method: "agent"`), khi gọi `PriceObservationInputSchema.parse`, thì trả về object, không ném lỗi.
- **AC4** — Cho từng biến thể lỗi sau, khi parse, thì bị từ chối (mỗi trường hợp một test):
  - `quoteText` rỗng hoặc chỉ có khoảng trắng;
  - `sourceUrl` rỗng hoặc không phải URL `http(s)`;
  - `priceMinVnd` = 0 hoặc âm;
  - `priceMaxVnd` < `priceMinVnd` (ví dụ 90000 < 95000);
  - giá không phải số nguyên (ví dụ 86000.5);
  - `region`, `variety`, `grade`, `priceBasis`, `method` ngoài tập giá trị ở mục 5 (ví dụ `variety: "musang_king"`, `method: "backfill"`);
  - `reportDate` không đúng dạng `YYYY-MM-DD`;
  - thiếu `priceBasis` (không có giá trị mặc định).
- **AC5** — Cho `quoteText: "Thái A 95.000 – 98.000 đ/kg"`, `priceMinVnd: 95000`, `priceMaxVnd: 99000`, khi gọi `assertPriceInQuote(obs)`, thì trả về `{ ok: false }` với lý do chứa "99.000". Với `priceMaxVnd: 98000` thì `{ ok: true }`. (Chỉ kiểm chuỗi dạng `95.000`; chuẩn hoá đầy đủ NFC / "85 nghìn" thuộc spec 003.)

### Họ nguồn

- **AC6** — Cho `config/policy.yaml` như mục 5, khi gọi `sourceFamilyOf("thuongtruong", policy)`, thì trả về `"banggianongsan"`; `sourceFamilyOf("giasaurieng_biz", policy)` → `"banggianongsan"`; `sourceFamilyOf("doanhnghiephoinhap", policy)` → `"doanhnghiephoinhap"`.
- **AC7** — Cho `source: "vietnambiz"` (không có trong `source_families`), khi gọi `sourceFamilyOf` hoặc `insertObservations`, thì ném lỗi "nguồn chưa khai báo: vietnambiz" và không ghi dòng nào. Chỉ nguồn đã khai báo trong policy mới được ghi.
- **AC8** — Cho `policy.yaml` có một nguồn nằm trong 2 họ khác nhau, khi `loadPolicy`, thì ném lỗi cấu hình.

### Ghi và đọc (`src/db/`)

- **AC9** — Cho 3 observation hợp lệ của ngày 2026-12-01, khi gọi `insertObservations(rows)`, thì trả về 3, và `getObservationsByDate("2026-12-01")` trả về đúng 3 dòng, mỗi dòng có `status = "pending"`, `rejectReason = null`, `sourceFamily` điền theo AC6.
- **AC10** — Cho một lần gọi `insertObservations` có 2 dòng trùng khoá unique (cùng ngày, nguồn, vùng, tỉnh, giống, loại, cơ sở giá, cách lấy), khi ghi, thì ném lỗi và **không** dòng nào của lần gọi đó được ghi (transaction). Cũng vậy nếu một dòng trùng với dòng đã có trong DB.
- **AC11** — Cho một dòng đã ghi, khi gọi `setObservationStatus(id, "rejected", "lệch 18% so với hôm qua")`, thì chỉ `status` và `reject_reason` đổi; mọi cột khác giữ nguyên (so từng cột trước/sau). `setObservationStatus(id, "rejected", "")` hoặc không có lý do → ném lỗi. `setObservationStatus(id, "used")` → `reject_reason` = null. Module **không** export hàm nào sửa được cột giá, câu gốc, URL, nguồn, ngày.
- **AC12** — Cho ngày 2026-12-01 có 5 observation, khi gọi `resetObservationStatuses("2026-12-01")`, thì cả 5 dòng về `pending`, `reject_reason = null`, các cột khác không đổi. (Dùng khi chạy lại `consolidate` cho một ngày.)

### Xoá dữ liệu cũ

- **AC13** — Cho DB hiện tại (dữ liệu 12–17/11), khi chạy `npm run db:reset-reports -- --confirm`, thì các bảng `daily_reports`, `china_market_prices`, `regional_prices_vn`, `local_supply_outlooks`, `district_weather_daily`, `price_forecasts`, `citations` còn 0 dòng; `growing_districts` (20 dòng) và `cost_parameters` (3 dòng) giữ nguyên số dòng và nội dung.
- **AC14** — Chạy `npm run db:reset-reports` **không** có `--confirm` thì script chỉ in số dòng sẽ xoá của từng bảng, thoát mã 1, DB không đổi.
- **AC15** — Khi chạy `db:reset-reports -- --confirm`, thì các file `data/staging/report-*.json`, `china-*.json`, `fundamentals-*.json`, `vn-prices-*.json` bị xoá; thư mục `data/staging/` vẫn còn (có `.gitkeep`). Script không đụng `data/private/` và `data/community-private.sqlite*`.
- **AC15c** (thêm 01/12/2026 theo Q12) — Khi chạy `db:reset-reports -- --confirm`, sau khi xoá thì chạy `VACUUM`: file DB nhỏ hơn trước khi xoá và `PRAGMA freelist_count` = 0 (không còn trang trống chứa dữ liệu cũ).
- **AC16** — Sau khi reset, `npm run build` qua; trang `/` hiện "Chưa có dữ liệu bản tin" (nhánh `!data` đã có trong `src/app/page.tsx`); trang `/lich-su` render không lỗi với DB rỗng. (Test: gọi `getLatestMarketDashboardData()` và `getMarketHistoryData()` trên DB rỗng không ném lỗi; trang kiểm tay.)
- **AC17** — Sau khi reset, `npm run intel:verify` in "Chưa có bản tin nào" và thoát mã 1 (giữ hành vi hiện tại); khi có bản tin thì in thêm dòng "Quan sát giá (price_observations): N dòng" cho ngày mới nhất.

## 4. Trường hợp lỗi và biên

- Số đơn ("Thái A 86.000") → `priceMinVnd = priceMaxVnd = 86000`.
- `province` không bắt buộc: bài chỉ ghi "Tây Nguyên" → `province = null`. Hai dòng cùng ô, một có `province = "Lâm Đồng"`, một `null` → hợp lệ, không trùng khoá (SQLite coi NULL khác nhau; khoá unique dùng `COALESCE(province, '')` để hai dòng cùng `null` vẫn bị coi là trùng).
- Cùng một nguồn ghi 2 số khác nhau cho cùng ô trong cùng bài → lần ghi thứ hai bị từ chối theo AC10. Việc chọn số nào là của bên trích (spec 002/003), không phải bảng này.
- `insertObservations([])` → trả về 0, không lỗi.
- `getObservationsByDate` ngày không có dữ liệu → mảng rỗng.
- `setObservationStatus` với `id` không tồn tại → ném lỗi.
- `config/policy.yaml` không có hoặc YAML sai → `loadPolicy` ném lỗi có tên file.
- Reset khi DB đã rỗng → chạy được, in 0 dòng mỗi bảng, thoát mã 0.

## 5. Dữ liệu và giao diện

**Bảng mới `price_observations`** (drizzle trong `src/db/schema.ts` + `CREATE TABLE IF NOT EXISTS` trong `scripts/init-db.ts`):

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | INTEGER PK autoincrement | |
| `report_date` | TEXT NOT NULL | `YYYY-MM-DD`, giờ VN |
| `source` | TEXT NOT NULL | phải có trong `source_families` |
| `source_family` | TEXT NOT NULL | tra từ `config/policy.yaml` lúc ghi |
| `region` | TEXT NOT NULL | `mien_tay` \| `mien_dong` \| `tay_nguyen` |
| `province` | TEXT NULL | ví dụ `Lâm Đồng` |
| `variety` | TEXT NOT NULL | `monthong` \| `ri6` |
| `grade` | TEXT NOT NULL | `A` \| `B` \| `C_kem` |
| `price_basis` | TEXT NOT NULL | `warehouse` \| `farmgate`, không có mặc định |
| `price_min_vnd` | INTEGER NOT NULL | VND/kg, > 0 |
| `price_max_vnd` | INTEGER NOT NULL | ≥ min |
| `quote_text` | TEXT NOT NULL | câu gốc |
| `source_url` | TEXT NOT NULL | |
| `method` | TEXT NOT NULL | `script` \| `agent` \| `agent_fallback` |
| `status` | TEXT NOT NULL DEFAULT `pending` | `pending` \| `used` \| `rejected` |
| `reject_reason` | TEXT NULL | bắt buộc khi `rejected` |
| `created_at` | TEXT NOT NULL | ISO |

Index: `idx_observations_date(report_date)`. Unique index: `(report_date, source, region, COALESCE(province, ''), variety, grade, price_basis, method)`.

Bất biến: sau khi ghi, chỉ `status` và `reject_reason` được đổi (qua `setObservationStatus` / `resetObservationStatuses`). Không có update/delete nào khác trong module.

**Module / hàm công khai:**

- `src/lib/validation/observation-schema.ts` (thuần): `PriceObservationInputSchema` (zod), type `PriceObservationInput`, `assertPriceInQuote(obs): { ok: true } | { ok: false; reason: string }`.
- `src/lib/policy.ts`: `loadPolicy(path = "config/policy.yaml"): Policy` (đọc file), `sourceFamilyOf(source: string, policy: Policy): string` (thuần).
- `src/db/observations.ts` (I/O):
  - `insertObservations(rows: PriceObservationInput[]): Promise<number>`
  - `getObservationsByDate(date: string): Promise<PriceObservation[]>`
  - `setObservationStatus(id: number, status: "used" | "rejected", reason?: string): Promise<void>`
  - `resetObservationStatuses(date: string): Promise<number>`
- `scripts/reset-reports.ts` + lệnh `npm run db:reset-reports` (cần `--confirm`).
- `scripts/verify-db.ts`: thêm một dòng đếm observation (AC17).
- Thêm thư viện đọc YAML (ví dụ `yaml`) vào `dependencies`.

**Cấu hình `config/policy.yaml`** (tạo mới, chỉ mục này; spec 004 thêm ngưỡng). Danh sách nguồn lấy đúng theo PRD mục 3:

```yaml
source_families:
  banggianongsan: [banggianongsan, giasaurieng_biz, thuongtruong]
  doanhnghiephoinhap: [doanhnghiephoinhap]
  nongnghiep_vn: [nongnghiep_vn]
```

## 6. Ngoài phạm vi

- Chuyển hay giữ lại bất kỳ số nào của 12–17/11 (đã quyết định không).
- Chạy lại pipeline để có bản tin mới sau khi xoá — website sẽ hiện "Chưa có dữ liệu" cho tới khi spec 006 (`daily.ts`) chạy lần đầu.
- Thêm cột `source_count`, `confidence_label` vào `regional_prices_vn` — spec 004/005.
- Sửa `fetch-vn-prices.ts`, `fetch-china-markets.ts` để ghi observation; `fetcher.ts`, retry, Playwright, lưu HTML; cách map "Thái"/"Ri6", "loại C", "xô/dạt/lỗi", giá kho/giá vườn từ trang nguồn — spec 002.
- Agent đọc báo, chuẩn hoá số đầy đủ, kiểm câu gốc trên HTML thật — spec 003.
- `consolidate`, lọc khoảng hợp lý, tự gộp họ nguồn khi trùng > 80% — spec 004.
- Hiển thị nguồn/nhãn trên web — spec 005.
- Đưa giá chợ Trung Quốc vào `price_observations` (vẫn ở `china_market_prices`).
- Xoá hay sửa bảng/feedback trong `data/community-private.sqlite*`, `data/private/`.
- Deploy lên Vercel.

## 7. Câu hỏi mở

Đã trả lời (30/11/2026) bằng quyết định "xoá dữ liệu cũ, làm lại từ đầu":

- [x] **Q1 — Độ tin của số backfill:** không còn backfill. Bỏ giá trị `method = "backfill"`.
- [x] **Q2 — Nạp file `vn-prices-2026-11-17.json`:** không nạp; file bị xoá cùng staging cũ (AC15).
- [x] **Q3 — Họ nguồn của `nhabeagri`, `giasaurieng_net`, `vietnambiz`:** không dùng. Chỉ khai báo các nguồn trong PRD mục 3; nguồn chưa khai báo thì không ghi được (AC7). Thêm nguồn mới = sửa `policy.yaml`.
- [x] **Q4 — Một nguồn nhiều số cho cùng ô:** không cho phép, khoá unique chặn (AC10). Bên trích phải chọn một số.
- [x] **Q5 — Giá kho hay giá vườn:** `price_basis` bắt buộc, không mặc định ở tầng bảng (AC4). Cách xác định từ bài báo/trang thuộc spec 002/003.
- [x] **Q6 — "C" có phải `C_kem`:** chuyển sang spec 002/003 (cách map). Bảng chỉ nhận `A`, `B`, `C_kem`.
- [x] **Q7 — Bất biến:** giữ một bảng như PRD mục 8; chỉ `status`/`reject_reason` được đổi (AC11, AC12).

Đã trả lời vòng 2 (30/11/2026):

- [x] **Q8 — Chấp nhận website trống:** đồng ý. Sau khi reset và deploy, production hiện "Chưa có dữ liệu" cho tới khi pipeline mới chạy lần đầu (spec 006). Không giữ bản production cũ.
- [x] **Q9 — Thời tiết, tỷ giá, chợ Trung Quốc 12–17/11:** xoá hết, kể cả `china_market_prices` và `district_weather_daily` (như AC13). Dự báo bắt đầu lại với lịch sử rỗng.

Không còn câu hỏi mở.

Mở sau review (01/12/2026), cần người duyệt quyết:

- [x] **Q10 — Kiểm "số có trong câu gốc" ở đâu?** `insertObservations` hiện không gọi `assertPriceInQuote`; spec chỉ yêu cầu hàm kiểm. Đề xuất: gọi luôn trong `insertObservations` (một chỗ chặn duy nhất cho luật 2), làm ở spec 002/003 khi có nguồn ghi thật. Hoặc để bên trích (002/003) tự kiểm trước khi ghi.
  - **Trả lời (01/12/2026):** đồng ý đề xuất. `insertObservations` sẽ gọi `assertPriceInQuote` và từ chối dòng sai. Phần này làm ở spec 002, không sửa trong spec 001.
- [x] **Q11 — Khoá lỗi ranh giới số trong `.feature`?** Đã sửa `assertPriceInQuote` để "5.000" không khớp bên trong "95.000" và thêm test thường. Có thêm 2 dòng (5000–98000, 95000–8000 → bị từ chối) vào Khung kịch bản AC5 của `acceptance.feature` không?
  - **Trả lời (01/12/2026):** có. Đã thêm 2 dòng vào AC5; test qua.
- [x] **Q12 — `VACUUM` sau khi reset?** `DELETE` không thu nhỏ file: `data/durian.sqlite` vẫn còn các trang trống chứa dữ liệu cũ (file 684 KB). Có thêm `VACUUM` vào cuối `reset-reports` (và chạy lại một lần) không?
  - **Trả lời (01/12/2026):** có. Thêm `VACUUM` sau bước xoá khi có `--confirm` (AC15c), rồi chạy lại một lần trên DB thật.

