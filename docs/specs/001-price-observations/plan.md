# Plan — Spec 001: bảng `price_observations` + xoá dữ liệu cũ

## Context

Spec `docs/specs/001-price-observations/spec.md` (đã duyệt 30/11/2026) yêu cầu:
1. Bảng mới `price_observations` lưu từng con số giá kèm câu gốc/URL, có hàm ghi/đọc/đổi trạng thái — nền cho spec 002–006.
2. `config/policy.yaml` với mục `source_families` (chỉ nguồn theo PRD mục 3).
3. Script xoá toàn bộ dữ liệu bản tin 12–17/11 (7 bảng + staging), giữ `growing_districts`, `cost_parameters`. Người dùng đã duyệt production hiện "Chưa có dữ liệu" tới khi pipeline mới chạy.

Plan được duyệt 30/11/2026. Làm theo `tasks.md` (test trước, code sau) trên nhánh `spec/001-price-observations`.

## Hiện trạng liên quan (đã đọc)

- `scripts/init-db.ts`: `initializeDatabaseSchemaAndSeed()` chạy `CREATE TABLE IF NOT EXISTS` cho 9 bảng qua `getLibsqlClient()` rồi seed 2 bảng danh mục. Không có migration tool; drizzle chỉ dùng để query.
- `src/db/index.ts`: `getLibsqlClient()` / `getDb()` singleton, luôn trỏ `data/durian.sqlite` (env chỉ nhận `libsql://`/`https://`).
- `src/db/schema.ts`: định nghĩa drizzle 11 bảng. Tests hiện có: `src/lib/engine/engine.test.ts` (vitest, alias `@` → `src`).
- `scripts/verify-db.ts`: đã in "❌ Chưa có bản tin nào…" và `exit(1)` khi DB rỗng (khớp AC17).
- `src/app/page.tsx`, `src/app/lich-su/page.tsx`: đã có nhánh rỗng khi `getMarketDashboardData()` / `getMarketHistoryData()` trả `null` (`src/lib/queries.ts:165`, `:305`). `src/app/lich-su/[date]/page.tsx` có `generateStaticParams` → mảng rỗng khi DB trống.
- `data/staging/` có 19 file được git theo dõi; `.gitignore` đã chặn `data/private/`, `community-private.sqlite*`.
- `js-yaml` chỉ có gián tiếp trong node_modules → thêm `yaml` (có sẵn type) vào `dependencies`.

## Thiết kế

### Testability: tiêm DB thay vì sửa singleton
Hàm I/O nhận tham số tuỳ chọn `db`/`client` (mặc định `getDb()` / `getLibsqlClient()`), để test chạy trên file SQLite tạm trong `os.tmpdir()`. Không sửa `src/db/index.ts`.

### File thay đổi / tạo mới

| File | Việc |
| --- | --- |
| `config/policy.yaml` | mới — `source_families` như spec mục 5 |
| `src/lib/policy.ts` | mới — `PolicySchema` (zod), `loadPolicy(path = "config/policy.yaml")` (đọc + parse YAML + kiểm 1 nguồn chỉ thuộc 1 họ, lỗi có tên file), `sourceFamilyOf(source, policy)` thuần, ném `nguồn chưa khai báo: <source>` |
| `src/lib/validation/observation-schema.ts` | mới — `PriceObservationInputSchema` (enum từ `RegionCode`/`VarietyCode`/`GradeCode` ở `src/db/constants.ts`; `priceBasis` bắt buộc; `method` ∈ `script`/`agent`/`agent_fallback`; giá `int().positive()`, refine max ≥ min; `quoteText` trim không rỗng; URL `http(s)`; date regex), `assertPriceInQuote(obs)` (format `toLocaleString("vi-VN")` → `95.000`, kiểm `includes` cho min và max) |
| `src/db/schema.ts` | thêm `priceObservations` (drizzle, cột như spec mục 5) + type `PriceObservation` |
| `scripts/init-db.ts` | tách `createTables(client: Client)` từ `initializeDatabaseSchemaAndSeed()` (giữ hành vi cũ), thêm `CREATE TABLE IF NOT EXISTS price_observations`, `idx_observations_date`, `CREATE UNIQUE INDEX IF NOT EXISTS uq_observations_cell ON price_observations(report_date, source, region, COALESCE(province,''), variety, grade, price_basis, method)` (index biểu thức chỉ ở SQL thô) |
| `src/db/observations.ts` | mới — `insertObservations(rows, { db?, policy? })`: parse từng dòng bằng schema, tra `sourceFamilyOf`, rồi `db.transaction` ghi tất cả (lỗi unique → rollback, ném); `getObservationsByDate(date, db?)`; `setObservationStatus(id, status, reason?, db?)` (rejected cần reason trim không rỗng; used → reason null; id không có → ném); `resetObservationStatuses(date, db?)` trả số dòng. Không export update/delete nào khác |
| `scripts/reset-reports.ts` | mới — `resetReports({ client?, stagingDir?, confirm })`: đếm 7 bảng; `confirm=false` → trả kế hoạch; `confirm=true` → `DELETE FROM` 7 bảng trong 1 batch `write`, xoá `report-*`, `china-*`, `fundamentals-*`, `vn-prices-*` `.json` trong `stagingDir`, tạo `.gitkeep`. CLI: không `--confirm` → in số dòng, `exit(1)`; DB rỗng → in 0, `exit(0)`. Không đụng `data/private`, `community-private` |
| `scripts/verify-db.ts` | thêm 1 truy vấn đếm `price_observations` của ngày mới nhất + dòng "Quan sát giá (price_observations): N dòng" |
| `package.json` | thêm `yaml`; script `"db:reset-reports": "tsx scripts/reset-reports.ts"` |
| `data/staging/.gitkeep` | mới (do script tạo khi reset) |

### Tests (viết trước code)

| File test | AC |
| --- | --- |
| `src/lib/validation/observation-schema.test.ts` | AC3, AC4 (mỗi biến thể 1 `it`), AC5 |
| `src/lib/policy.test.ts` (YAML tạm) | AC6, AC7 (`sourceFamilyOf`), AC8, file thiếu/YAML sai |
| `src/db/observations.test.ts` (SQLite tạm + `createTables`) | AC1 (cột qua `PRAGMA table_info`, index qua `PRAGMA index_list`, chạy 2 lần), AC2 (bản sao `data/durian.sqlite` trong tmp: 9 bảng giữ cấu trúc + số dòng), AC7 (insert nguồn lạ → 0 dòng), AC9, AC10 (trùng trong lô; trùng với DB; `province` null×2 trùng; null vs "Lâm Đồng" không trùng), AC11, AC12, biên (`[]`, ngày rỗng, id không có) |
| `scripts/reset-reports.test.ts` (bản sao DB + staging tạm) | AC13, AC14, AC15, reset DB rỗng |
| `src/lib/queries.empty.test.ts` (`vi.mock("@/db")` trả DB tạm rỗng) | AC16 phần tự động: `getLatestMarketDashboardData()`/`getMarketHistoryData()` trả `null`, không ném |

Kiểm bằng lệnh/tay: AC16 (build + mở `/`, `/lich-su`), AC17 (`npm run intel:verify` trước/sau khi có observation).

### Thứ tự thực hiện thật trên repo
1. Code + test xanh (`npm test`).
2. Commit code: `feat(db): bảng price_observations, policy.yaml, script reset-reports (spec 001)`.
3. Chạy `npm run db:init` (tạo bảng mới trên DB thật) rồi `npm run db:reset-reports` (xem số dòng) → `-- --confirm`.
4. `npm run build`, `npm run lint`, `npm run intel:verify`, kiểm tay `npm run dev` trang `/`, `/lich-su`.
5. Commit riêng: `chore(data): xoá dữ liệu bản tin 12–17/11 để làm lại theo pipeline mới (spec 001)`.
6. Gọi subagent `spec-reviewer`, sửa theo review, tick `tasks.md`. Không push / deploy trừ khi người dùng yêu cầu.

### Rủi ro
- `generateStaticParams` trả `[]` có thể làm `next build` lỗi trên Next 16 → nếu xảy ra: dừng, ghi vào "Câu hỏi mở" của spec (sửa trang ngoài phạm vi), không tự sửa.
- `db.transaction` của drizzle/libsql với file local: nếu không rollback đúng, dùng `client.batch(stmts, "write")` (atomic).

## Verification
- `npm test` — toàn bộ AC1–AC16 (phần tự động) xanh.
- `npm run db:reset-reports` (không cờ) in số dòng 7 bảng, mã thoát 1, `git status` không đổi.
- Sau `--confirm`: `sqlite3 data/durian.sqlite "select count(*) from daily_reports"` = 0; `growing_districts` = 20, `cost_parameters` = 3; `ls data/staging` chỉ còn `.gitkeep`.
- `npm run build`, `npm run lint` qua; `npm run dev` → `/` hiện "Chưa có dữ liệu bản tin", `/lich-su` hiện trang rỗng.
- `npm run intel:verify` in "Chưa có bản tin nào", mã 1.
