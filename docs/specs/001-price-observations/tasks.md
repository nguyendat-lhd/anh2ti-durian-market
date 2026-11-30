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
- [ ] T10 `npm test`, `npm run lint`, `npm run build` qua; commit code
- [ ] T11 Chạy `db:init` + `db:reset-reports -- --confirm` trên DB thật; build; kiểm `/`, `/lich-su`, `intel:verify`; commit dữ liệu riêng
- [ ] T12 `spec-reviewer` → sửa → tick hết tasks, cập nhật trạng thái spec
