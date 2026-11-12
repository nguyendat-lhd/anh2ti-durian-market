---
name: durian-market-intel
description: >-
  Use this skill to collect, verify, compute, and publish the daily Vietnamese durian market
  price & forecast report (1x/day) across 3 regions (Miền Tây, Miền Đông, Tây Nguyên) and
  2 varieties (Monthong & Ri6). Triggers include "tổng hợp giá sầu riêng hôm nay",
  "chạy bản tin giá sầu", "cập nhật dự báo giá sầu riêng", "update durian market".
---

# Quy trình Tổng hợp & Dự báo Giá Sầu Riêng Hàng Ngày (`durian-market-intel`)

Skill này vận hành dưới máy local 1 lần/ngày để thu thập dữ liệu thị trường (Trung Quốc – Cửa khẩu – Thái Lan – 3 Vùng Việt Nam – 18 Huyện trồng), chạy Engine tính toán định lượng dưới hậu trường và trình bày kết quả gọn gàng lên giao diện Web.

## Các Nguyên tắc Trình bày & Nội dung Bắt buộc (Strict Guardrails)

1. **Tuyệt đối KHÔNG khuyến nghị Mua hay Bán:** Không viết bất kỳ lời khuyên "nên cắt bán", "nên neo vườn" hay "nên gom hàng".
2. **Không bàn chuyện Lời / Lỗ / Hòa vốn hay phơi bày chi tiết công thức gây tranh cãi:** Engine định lượng chạy ngầm để tính toán khung dự báo chính xác, nhưng nội dung hiển thị cho người xem chỉ trình bày mặt bằng giá trong ngày và khung dự báo 3 – 5 – 7 ngày một cách trung lập, đơn giản, rõ ràng.
3. **Chỉ dẫn chứng các Nguồn Công Khai mà người xem có thể tự bấm vào xác thực (`tier: 1` hoặc `2` có URL thực):**
   - Bạn vẫn có thể tham khảo hoặc đối chiếu thêm các nguồn tổng hợp nội bộ / thông tin được cung cấp riêng để chốt con số sát thực tế nhất, **nhưng tuyệt đối không đưa các nguồn không xác thực công khai được vào mảng `citations` và không nhắc tới chúng trên giao diện**.

---

## Các Bước Thực hiện Hàng Ngày

### Bước 0: Đồng bộ Phản hồi Thực địa từ Người dùng & Danh sách Nhận tin
```bash
npm run intel:community
```
- Lệnh này tự động tải toàn bộ lượt đánh giá chất lượng bản tin (`Sát thực tế` / `Lệch nhẹ` / `Chưa sát`, tín hiệu `Giá thực tế cao hơn / thấp hơn`, ghi chú giá thực tế từ nhà vườn & vựa) cùng danh sách đăng ký nhận tin qua **Zalo / Email** từ kho riêng tư Vercel Private Blob về `data/community-private.sqlite` (đã gitignore để bảo mật thông tin cá nhân).
- **Cách dùng để cải thiện bản tin:** Kiểm tra kỹ các vùng bị báo lệch giá hôm trước để đối chiếu chéo kỹ hơn khi chốt khung giá ngày mới; đồng thời danh sách người nhận tin sáng được xuất ra tại `data/private/active-subscribers.json`.

### Bước 1: Quét Tự động Thời tiết 18 Huyện Trọng điểm & Tỷ giá `CNY/VND`
```bash
npm run intel:fundamentals -- YYYY-MM-DD
```
Kết quả được lưu tại `data/staging/fundamentals-YYYY-MM-DD.json`.

### Bước 2: Thu thập & Đối chiếu Thông tin Thị trường
1. **Chợ Đầu Mối Trung Quốc (`CN`):** Quét giá sỉ tại Chợ Giang Nam – Quảng Châu (`jnmarket.net`) và Chợ Gia Hưng – Chiết Giang (`jxsgsc.com`), quy đổi về **NDT/kg trái tịnh** cho `越南金枕` (Monthong VN), `越南干尧` (Ri6 VN) và `泰国金枕` (Monthong Thái).
2. **Cửa khẩu & Kiểm dịch (`VN` / `CN`):** Ghi nhận tình hình thông quan tại Hữu Nghị, Tân Thanh (`langson.gov.vn`) và thông tin kiểm dịch từ Cục BVTV (`ppd.gov.vn`).
3. **Thị trường Thái Lan (`TH`):** Ghi nhận tiến độ mùa vụ Chanthaburi / Chumphon và chợ `Talaad Thai` (`talaadthai.com`).
4. **Giá các Khu vực Việt Nam (`Miền Tây`, `Miền Đông`, `Tây Nguyên`) & Nguồn cung Địa phương (`Optional`):**
   - **Chỉ điền giá cho khu vực thực sự đang có hàng và thu thập được dữ liệu giao dịch trong ngày** (có thể là **1 vùng**, **2 vùng** hoặc **3 vùng** tùy thời điểm mùa vụ trong năm).
   - Với khu vực đang nghỉ vụ hoàn toàn hoặc không thu thập được dữ liệu vùng trồng tại thời điểm hiện tại: **không gán giá ước đoán**; hãy bỏ qua vùng đó trong `vnRegionalPrices` hoặc để `isInSeason: false` kèm `warehousePriceMin/Avg/Max: null` và ghi rõ lý do ngắn gọn trong `seasonNote`. Giao diện Hero, Bảng giá chi tiết và Khung dự báo sẽ tự động co giãn bố cục tương ứng cho 1 vùng, 2 vùng hoặc 3 vùng và chỉ hiện dòng ghi chú nhỏ gọn.
   - *(Optional)* Nếu có thông tin tiến độ mùa vụ / độ khan hiếm nguồn cung tại địa phương thì điền vào `localSupplyOutlooks`, nếu không có thì để mảng rỗng `[]`.
   - Trong mảng `citations`, **chỉ ghi các nguồn công khai có đường link để người xem tự kiểm chứng**.

### Bước 3: Nạp vào SQLite & Kiểm tra Build
```bash
npm run intel:ingest -- data/staging/report-YYYY-MM-DD.json
npm run intel:verify
npm run build
```
- Lệnh `intel:ingest` tự động giữ nguyên lịch sử các ngày cũ trong `data/durian.sqlite` (chỉ ghi đè nếu chạy lại trùng `reportDate`), nhờ đó trang `/lich-su`, các URL lưu trữ `/lich-su/YYYY-MM-DD` và bảng **Đối Chiếu Khung Dự Báo Cũ vs. Giá Thực Tế** tự động cập nhật khi các kỳ `+3`, `+5`, `+7` ngày đến hạn.
- Sau khi kiểm tra nhanh trên `http://localhost:3005` và `http://localhost:3005/lich-su`, commit `data/durian.sqlite` và `git push` lên Vercel.
