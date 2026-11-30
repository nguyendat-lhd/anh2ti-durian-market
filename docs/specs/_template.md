# Spec NNN — <Tên tính năng>

- **Trạng thái:** Nháp | Đã duyệt | Đang làm | Xong
- **PRD liên quan:** `docs/06-prd.md` mục <số>
- **Phụ thuộc:** <spec khác, hoặc "không">

## 1. Mục tiêu

<1–2 câu: tính năng này giải quyết gì, cho ai.>

## 2. User story

- Là <ai>, tôi muốn <gì>, để <lợi ích>.

## 3. Tiêu chí chấp nhận

Viết bằng **Gherkin** trong `acceptance.feature` cùng thư mục (mẫu: `docs/specs/_template.feature`). Đó là nguồn sự thật để test; mỗi kịch bản có tag `@ACn` và một test chạy bằng `@amiceli/vitest-cucumber`.

Ở đây chỉ để bảng tóm tắt:

| Nhóm | Kịch bản |
| --- | --- |
| <nhóm> | @AC1, @AC2 |

## 4. Trường hợp lỗi và biên

- <Đầu vào rỗng, nguồn lỗi, số vô lý, trùng lặp, ngày khác…> → <hành vi mong muốn>.

## 5. Dữ liệu và giao diện

- Bảng / cột / type mới hoặc thay đổi:
- Hàm / module công khai (chữ ký):
- Cấu hình trong `config/policy.yaml`:

## 6. Ngoài phạm vi

- <Những gì spec này cố ý KHÔNG làm.>

## 7. Câu hỏi mở

- [ ] <Điều cần người quyết định trước khi code.>
