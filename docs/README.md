# Tài liệu Nghiên cứu Thị trường & Thiết kế Hệ thống Dự báo Giá Sầu Riêng Việt Nam

Bộ tài liệu này tổng hợp toàn bộ kết quả **nghiên cứu thị trường (Market Research)**, **bóc tách chi phí chuỗi cung ứng xuất khẩu**, **chiến lược thu thập dữ liệu đa nguồn (Trung Quốc – Thái Lan – Việt Nam)** và **phương pháp tính toán định lượng** làm nền tảng trước khi triển khai hệ thống **Anh2Ti Durian Market**.

## Mục tiêu cốt lõi của hệ thống
1. **Khách quan cho cả Bên Mua (Vựa/Kho đóng gói) và Bên Bán (Nông dân):** Xóa bỏ tình trạng nhiễu loạn thông tin ("giá câu vườn" ảo hoặc tin đồn "tắc biên" ép giá) bằng công thức định giá ngược chuỗi cung ứng (**Netback Pricing**) minh bạch từng cấu phần chi phí.
2. **Mọi con số đều có nguồn dẫn gốc (Cited Evidence):** Ghi nhận rõ ràng nguồn từ chợ đầu mối Trung Quốc, thông báo hải quan/cửa khẩu đến bảng giá kho nội địa và báo cáo nông nghiệp địa phương.
3. **Chỉ dự báo Khung giá khách quan — Không khuyến nghị Mua hay Bán:** Hệ thống tuyệt đối không đưa ra lời khuyên "cắt bán ngay" hay "neo vườn", bởi không có thông số sinh học riêng của từng vườn và điều kiện cụ thể tại từng xã/ấp. Hệ thống chỉ cung cấp **Khung dự báo giá 3–5–7 ngày**, **dữ liệu thời tiết chi tiết tới 18 huyện trọng điểm** và **tín hiệu sản lượng cung ứng địa phương** để người mua và người bán tự ra quyết định.

---

## Danh mục Tài liệu Nghiên cứu

| STT | Tài liệu | Nội dung trọng tâm |
| :-: | :--- | :--- |
| **01** | [01-market-landscape-and-seasonality.md](./01-market-landscape-and-seasonality.md) | **Bức tranh Thị trường, Phân hạng & Mùa vụ:** Đặc thù chuỗi cung ứng Việt – Trung, ma trận lịch thu hoạch 12 tháng giữa **3 vùng Việt Nam** (Miền Tây, Miền Đông, Tây Nguyên) và **2 vùng Thái Lan** (Chanthaburi, Chumphon), tiêu chuẩn phân loại **Monthong & Ri6**, quy định kiểm dịch **Cadimi & Vàng O** của GACC. |
| **02** | [02-supply-chain-cost-and-netback-model.md](./02-supply-chain-cost-and-netback-model.md) | **Chi phí Chuyến hàng & Mô hình Định giá Ngược:** Bóc tách chi phí thực tế 1 container lạnh 40RF/45RF (~17,5–18 tấn trái tịnh) từ 3 vùng VN sang chợ Giang Nam (Quảng Châu) & Gia Hưng (Chiết Giang), thuế VAT 9%, hoa hồng sạp, hao hụt ngót cân và kiểm chứng toán học với giá thị trường thực tế. |
| **03** | [03-data-sources-and-collection-strategy.md](./03-data-sources-and-collection-strategy.md) | **Chiến lược Thu thập Dữ liệu 5 Tầng:** Danh mục nguồn dữ liệu cụ thể, **lưới theo dõi thời tiết cấp huyện (18 huyện có sản lượng sầu riêng lớn nhất)**, **tham số dự báo sản lượng cung ứng địa phương (`Optional`)**, quy tắc chống thao túng giá và chuẩn lưu trữ bằng chứng (`Citation Schema`). |
| **04** | [04-forecasting-methodology-and-architecture.md](./04-forecasting-methodology-and-architecture.md) | **Phương pháp Dự báo & Kiến trúc Triển khai:** Mô hình dự báo khung giá 3–7 ngày (tích hợp độ trễ TQ, cửa khẩu, đối thủ, thời tiết 18 huyện & độ khan hiếm nguồn cung địa phương), nguyên tắc trung lập không khuyến nghị mua/bán, và kiến trúc **Local Antigravity Skill + Vercel + SQLite**. |
| **05** | [05-design-system-and-ui-spec.md](./05-design-system-and-ui-spec.md) | **Quy chuẩn UI & Design System (`anh2ti.com`):** Đồng bộ toàn bộ bảng màu thương hiệu (`#2B4A21`, `#DEAA21`, `#F2F4DE`, `#1C2915`, `#9F2038`), font `Roboto`, cấu trúc `Header`/`Footer`, `Filter Pills`, `Cards` và khung bố cục trang chủ từ mã nguồn `anh2ti-portal`. |
| **06** | [06-prd.md](./06-prd.md) | **PRD gọn (bản dùng để code):** một workflow mỗi sáng 8:45 gồm 4 bước thu thập → tính → kiểm → đăng; 1 agent đọc báo kiêm dự phòng khi parser hỏng; quy tắc hợp nhất giá, nhãn tin cậy và xử lý lỗi thu thập. |
| **07** | [07-prd-ban-mo-rong.md](./07-prd-ban-mo-rong.md) | **PRD mở rộng (tham khảo sau):** thiết kế đầy đủ theo DDD và hub & spoke, 9 agent và các worker, điểm tin cậy chi tiết, lộ trình nhiều giai đoạn. Chỉ dùng khi cần mở rộng. |

---

## Phạm vi Triển khai Giai đoạn 1 (MVP)
- **Khu vực địa lý:** Toàn bộ **3 vùng trọng điểm** (Miền Tây ĐBSCL, Miền Đông Nam Bộ, Tây Nguyên) kèm theo dõi thời tiết chi tiết tại **18 huyện/thị có sản lượng lớn nhất**.
- **Giống sầu riêng chủ lực:** **Monthong (Sầu Thái / Dona - `金枕`)** và **Ri6 (`干尧`)**, tách theo phẩm cấp **Loại A**, **Loại B** và **Hàng xô / Kem**.
- **Tham số mở rộng (`Optional`):** Dự báo/ước tính sản lượng cung ứng tại từng địa phương để phản ánh tác động khan hiếm hoặc rộ hàng lên khung giá.
- **Tần suất xuất bản:** **1 lần/ngày** (khung giờ sáng sau khi chợ đầu mối Trung Quốc mở cont và các kho lớn tại Việt Nam niêm yết giá thu mua).
- **Hạ tầng khởi điểm:** (Đã thay bằng workflow tự động trên GitHub Actions, xem [06-prd.md](./06-prd.md).) Trước đây chạy tổng hợp kiểm duyệt bằng **Antigravity Skill dưới máy local**, lưu trữ vào **SQLite (`@libsql/client` + Drizzle ORM)** và xuất bản lên **Vercel** (sẵn sàng nâng cấp lên Cloud SQLite / Turso khi mở rộng).
