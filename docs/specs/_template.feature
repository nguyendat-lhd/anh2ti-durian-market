# language: vi
# Spec NNN — <Tên tính năng>
# Quy ước:
# - Mỗi Kịch bản kiểm MỘT hành vi, có tag @ACn (ACnb, ACnc cho biến thể).
# - Dùng số và dữ liệu cụ thể; nhiều trường hợp cùng dạng thì dùng "Khung kịch bản" + "Dữ liệu".
# - Bước "Thì" phải kiểm được bằng máy (không viết "hoạt động tốt", "nhanh").
# - Dùng đúng thuật ngữ trong CLAUDE.md.

Tính năng: <tên>
  Để <lợi ích>
  Là <ai>
  Tôi muốn <gì>

  Bối cảnh:
    Cho <điều kiện chung cho mọi kịch bản, nếu có>

  @AC1
  Kịch bản: <hành vi chính>
    Cho <dữ liệu đầu vào cụ thể>
    Khi <hành động>
    Thì <kết quả đo được>
    Và <kết quả phụ>

  @AC2
  Khung kịch bản: <nhiều trường hợp cùng dạng>
    Cho <đầu vào> "<tham số>"
    Khi <hành động>
    Thì <kết quả> "<kỳ vọng>"

    Dữ liệu:
      | tham số | kỳ vọng |
      | ...     | ...     |
