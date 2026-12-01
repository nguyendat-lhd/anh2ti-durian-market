# Tasks — Spec 001


- [x] T1 Ghi `plan.md`, `tasks.md` vào `docs/specs/001-price-observations/`
- [x] T2 `npm i yaml`; thêm script `db:reset-reports`
- [x] T3 Test `observation-schema.test.ts` (đỏ) → code `observation-schema.ts` (xanh)
- [x] T4 Test `policy.test.ts` (đỏ) → `config/policy.yaml` + `src/lib/policy.ts` (xanh)
- [x] T5 Tách `createTables(client)` trong `init-db.ts`; thêm bảng + index; drizzle `priceObservations`
- [x] T6 Test `observations.test.ts` (đỏ) → `src/db/observations.ts` (xanh)
- [x] T7 Test `reset-reports.test.ts` (đỏ) → `scripts/reset-reports.ts` (xanh)
- [x] T8 Test `queries.empty.test.ts` (AC16 tự động)
- [x] T9 `verify-db.ts` thêm dòng observation (AC17)
- [x] T9b Viết lại `acceptance.feature` theo spec đã duyệt (AC1–AC17), step definitions `src/db/price-observations.feature.test.ts` (`@amiceli/vitest-cucumber@5`, hợp với vitest 3)
- [x] T10 `npm test`, `npm run lint`, `npm run build` qua; commit code (lint cần `eslint.config.mjs` — commit chore riêng)
- [x] T11 Chạy `db:init` + `db:reset-reports -- --confirm` trên DB thật (xoá 494 dòng, 19 file); build; `next start` → `/` và `/lich-su` trả 200 với thông báo "Chưa có dữ liệu"; `intel:verify` báo DB rỗng, mã 1; commit dữ liệu riêng (e3d3ef3)
- [x] T12 `spec-reviewer` (đạt sau khi sửa) → sửa ranh giới số trong `assertPriceInQuote`, trim `province`, kiểm ngày có thật, test max không nguyên, test CLI `--confirm`, bỏ test AC2 trên bản sao DB thật, `verify-db` dùng `count()`; 3 câu hỏi còn lại ghi vào spec (Q10–Q12)
- [x] T13 Trả lời Q10–Q12: Q10 ghi sang spec 002; thêm 2 dòng ranh giới số vào AC5 (Q11); thêm AC15c + `VACUUM` trong `reset-reports` (Q12), test đỏ → xanh
- [x] T14 Chạy `db:reset-reports -- --confirm` trên DB thật để VACUUM; commit dữ liệu riêng
