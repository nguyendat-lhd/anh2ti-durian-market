# CLAUDE.md — Anh 2 Tí Durian Market

Website bản tin giá sầu riêng Việt Nam (Next.js 16 + SQLite/Drizzle, deploy Vercel). Mỗi sáng một workflow tự động thu thập → tính → kiểm → đăng.

- **PRD bản dùng để code:** `docs/06-prd.md`. Đọc trước khi làm bất kỳ spec nào.
- Bản mở rộng (chỉ tham khảo, KHÔNG làm nếu spec không yêu cầu): `docs/07-prd-ban-mo-rong.md`.
- Nghiệp vụ nền: `docs/01`–`05` (thị trường, netback, nguồn dữ liệu, dự báo, UI).

## Lệnh

| Việc | Lệnh |
| --- | --- |
| Chạy web local | `npm run dev` (http://localhost:3005) |
| Test | `npm test` (vitest) |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Lấy dữ liệu | `npm run intel:vn -- YYYY-MM-DD`, `intel:china`, `intel:fundamentals` |
| Kiểm DB | `npm run intel:verify` |

## Ngôn ngữ nghiệp vụ (dùng đúng tên này trong code, DB, prompt, UI)

| Thuật ngữ | Tên trong code | Nghĩa |
| --- | --- | --- |
| Ô | `cell` | ngày × vùng × giống × loại × cơ sở giá |
| Vùng | `region`: `mien_tay`, `mien_dong`, `tay_nguyen` | |
| Giống | `variety`: `monthong`, `ri6` | |
| Loại | `grade`: `A`, `B`, `C_kem` | |
| Giá kho / giá vườn | `warehouse` / `farmgate` | giá vườn = giá kho − chênh kho–vườn của hôm qua |
| Nguồn / họ nguồn | `source` / `sourceFamily` | các nguồn dùng chung bộ số là một họ; mỗi họ một phiếu |
| Quan sát giá | `PriceObservation` (bảng `price_observations`) | một con số từ một nguồn, kèm câu gốc, bất biến |
| Nhãn tin cậy | `confidenceLabel` | `3+`, `2`, `1`, `carried`, `none` |
| Ngày bản tin | `reportDate` (D) | theo giờ Việt Nam; chợ Trung Quốc dùng phiên D-1 |

## Luật bất biến — không được vi phạm

1. **AI không chốt giá.** LLM chỉ trích số từ văn bản (kèm câu gốc). Chốt giá là hàm code `consolidate`.
2. **Mọi con số có câu gốc và URL**, và code phải kiểm câu gốc có thật trong nội dung đã tải, số có trong câu gốc. Không có thì loại.
3. **Thà ghi "chưa có số liệu" còn hơn đăng số sai.** Không bịa, không nội suy ngoài quy tắc mang giá sang (tối đa 3 ngày).
4. **Không khuyến nghị mua/bán, không bàn lời/lỗ** trong bất kỳ text nào hiển thị.
5. **Logic nghiệp vụ là hàm thuần:** `consolidate`, `src/lib/engine/*` không gọi DB, HTTP, file hay LLM. I/O nằm ở `scripts/` và `src/db/`.
6. **Ngưỡng và tham số nằm trong `config/policy.yaml`**, không hardcode trong code.
7. **Dữ liệu cá nhân:** không đọc `data/private/`, `data/community-private.sqlite*`; không đưa thông tin liên lạc vào prompt hay log.

## Quy trình làm việc (Spec-Driven)

1. Mỗi tính năng có `docs/specs/NNN-slug/spec.md` và `acceptance.feature` (Gherkin tiếng Việt), tạo bằng `/spec`.
2. Trước khi code: viết `plan.md` (file nào, interface, schema) và `tasks.md` trong cùng thư mục, chờ người duyệt.
3. Test trước: mỗi kịch bản trong `acceptance.feature` có step definitions chạy bằng `@amiceli/vitest-cucumber` (file `*.feature.test.ts`). Chạy cho thấy đỏ, rồi mới code cho xanh. Không sửa `.feature` để test qua — nếu kịch bản sai thì hỏi người duyệt.
4. **Chỉ làm đúng phạm vi spec.** Thấy việc khác cần làm thì ghi vào phần "Câu hỏi mở" của spec, không tự làm.
5. Xong thì gọi subagent `spec-reviewer`, sửa theo review, rồi commit. Mỗi spec một nhánh `spec/NNN-slug`.

## Định nghĩa "xong"

- Mọi kịch bản `@ACn` trong `acceptance.feature` đều chạy và qua trong `npm test` (không kịch bản nào bị skip).
- `npm run build` và `npm run lint` qua.
- Không sửa file ngoài phạm vi spec; không đổi schema ngoài những gì spec/plan ghi.
- `tasks.md` được tick đủ.

## Không được làm

- Sửa tay `data/durian.sqlite` hay `data/staging/*.json` của các ngày đã đăng.
- `git push --force`, `vercel deploy`, đổi secrets — trừ khi người dùng yêu cầu rõ.
- Commit `.env*`, `.claude/settings.local.json`.
