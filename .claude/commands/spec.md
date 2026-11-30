---
description: Viết spec cho một tính năng từ PRD (chưa code)
argument-hint: <NNN> <tên-ngắn> [ghi chú thêm]
---

Viết spec cho tính năng: **$ARGUMENTS**

Làm theo đúng thứ tự:

1. Đọc `CLAUDE.md`, `docs/06-prd.md`, `docs/specs/_template.md`, và các spec đã có trong `docs/specs/` (để không trùng và để biết phụ thuộc).
2. Xác định phần nào của PRD thuộc tính năng này (bảng "Kế hoạch làm" ở mục 9 là danh sách gợi ý). Chỉ lấy phần đó.
3. Đọc code hiện có liên quan (dùng Grep/Glob) để spec khớp thực tế: tên bảng, hàm, script đang có.
4. Tạo 2 file trong `docs/specs/<NNN>-<tên-ngắn>/`:
   - `spec.md` theo `docs/specs/_template.md`.
   - `acceptance.feature` theo `docs/specs/_template.feature`: **Gherkin tiếng Việt** (`# language: vi`, từ khoá Tính năng / Kịch bản / Khung kịch bản / Dữ liệu / Cho / Khi / Thì / Và). Mỗi kịch bản một hành vi, có tag `@ACn`, có số cụ thể, bước "Thì" kiểm được bằng máy. Nhiều trường hợp cùng dạng thì dùng Khung kịch bản + Dữ liệu.
   - Số liệu mẫu lấy từ dữ liệu thật trong repo/DB thì phải kiểm lại là có thật (truy vấn hoặc grep), không tự đặt.
   - Dùng đúng thuật ngữ trong `CLAUDE.md`.
   - Ghi rõ phần "Ngoài phạm vi" để chặn làm lan.
   - Không tự đoán điều PRD không nói: đưa vào "Câu hỏi mở".
5. **Không viết code, không tạo plan hay tasks** ở bước này.
6. Kết thúc bằng tóm tắt ngắn: số tiêu chí, phụ thuộc, các câu hỏi mở cần người trả lời.

Sau khi spec được duyệt, bước tiếp theo là vào plan mode để viết `plan.md` và `tasks.md` cạnh spec.
