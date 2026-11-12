---
name: durian-market-intel
description: >-
  Use this skill to collect, verify, compute, and publish the daily Vietnamese durian market
  price & forecast report (1x/day) across 3 regions (Miền Tây, Miền Đông, Tây Nguyên) and
  2 varieties (Monthong & Ri6). Triggers include "tổng hợp giá sầu riêng hôm nay",
  "chạy bản tin giá sầu", "cập nhật dự báo giá sầu riêng", "update durian market".
---

# Quy trình Tổng hợp & Dự báo Giá Sầu Riêng Hàng Ngày (`durian-market-intel`)

Skill này vận hành dưới máy local 1 lần/ngày để thu thập dữ liệu đa ngôn ngữ có nguồn dẫn gốc (Trung Quốc – Cửa khẩu – Thái Lan – 3 Vùng Việt Nam – 18 Huyện trồng), chạy Engine tính toán định lượng và ghi vào `data/durian.sqlite` trước khi đẩy lên Vercel.

## Các Nguyên tắc Bắt buộc (Strict Guardrails)

1. **Tuyệt đối KHÔNG khuyến nghị Mua hay Bán:** Không được viết bất kỳ câu khuyên "nên cắt bán ngay", "nên giữ vườn" hay "nên gom hàng" trong phần tóm tắt thị trường. Chỉ mô tả diễn biến khách quan.
2. **Mọi con số đều qua Engine Toán học:** Không tự suy đoán giá hòa vốn hay giá dự báo bằng LLM. Chỉ nhập giá thực tế thu thập được vào file staging JSON, sau đó chạy `npm run intel:ingest` để code định lượng tự tính `fairValueWarehouseVnd` và khung dự báo `3 – 5 – 7 ngày`.
3. **Kiểm chéo ≥ 3 nguồn & Lưu đầy đủ Citations:** Giá thu mua nội địa phải đối chiếu từ tối thiểu 3 nguồn độc lập (loại bỏ giá "câu vườn" cao đột biến hoặc đè giá ảo). Mọi thông tin từ Trung Quốc đến Việt Nam phải lưu URL gốc và đoạn trích dẫn nguyên văn vào mảng `citations`.

---

## Các Bước Thực hiện Hàng Ngày

### Bước 1: Quét Tự động Thời tiết 18 Huyện Trọng điểm & Tỷ giá `CNY/VND`
Chạy script tự động gọi Open-Meteo Multi-Location API và API tỷ giá:
```bash
npm run intel:fundamentals -- YYYY-MM-DD
```
Kết quả được lưu tại `data/staging/fundamentals-YYYY-MM-DD.json` (gồm mưa 3 ngày qua, mưa 7 ngày qua, dự báo mưa 5 ngày tới, độ ẩm, nhiệt độ của 18 huyện trồng VN + Quảng Châu + Gia Hưng).

### Bước 2: Tìm kiếm & Đối chiếu Chéo 4 Nhóm Nguồn Tin (Bằng `search_web`)
Thực hiện các truy vấn tìm kiếm cho ngày hôm nay:
1. **Chợ Đầu Mối Trung Quốc (`CN`):**
   - Truy vấn: `"江南果菜批发市场" OR "嘉兴水果市场" 榴莲 越南 金枕 干尧 价格 行情`
   - Quy đổi toàn bộ đơn vị `元/斤` ($\times 2$) hoặc `元/箱` (chia trọng lượng trái tịnh ~17–17.5kg) về **NDT/kg trái tịnh** cho `越南金枕` (Monthong VN), `越南干尧` (Ri6 VN) và `泰国金枕` (Monthong Thái).
2. **Cửa khẩu & Kiểm dịch GACC (`CN` / `VN`):**
   - Truy vấn tình hình thông quan cửa khẩu Hữu Nghị, Tân Thanh, Bắc Luân II, Kim Thành và cảnh báo kiểm nghiệm Cadimi / Vàng O từ Cục BVTV hoặc GACC. Chấm điểm `borderStatusScore` trong khoảng `[-2.0, +1.0]` (`0` đến `+0.5` là thông thoáng bình thường).
3. **Đối thủ Thái Lan (`TH`):**
   - Kiểm tra tiến độ mùa vụ Chanthaburi (T4–T6) / Chumphon (T7–T10) và giá sỉ tại `Talaad Thai` để chấm điểm `thaiCompetitionScore` (`+0.5` đến `+1.0` nếu Thái Lan đang trái vụ ít hàng; `-1.0` đến `-2.0` nếu Thái Lan đang rộ đỉnh vụ).
4. **Giá Kho & Vườn 3 Khu vực Việt Nam + Sản lượng Cung ứng Địa phương (`Optional`):**
   - Truy vấn giá thu mua sáng nay cho **Monthong** và **Ri6** (Loại A, Loại B, Hàng C/Kem) tại **Miền Tây** (Tiền Giang, Bến Tre...), **Miền Đông** (Đồng Nai, Bình Phước, Đạ Huoai) và **Tây Nguyên** (Đắk Lắk, Lâm Đồng...).
   - Nếu vùng nào đang hoàn toàn nghỉ vụ (không có giao dịch đại trà), đặt `isInSeason: false` và giá kho `null` (Engine vẫn tính giá hòa vốn tham chiếu từ TQ).
   - *(Optional)* Nếu có báo cáo về tiến độ thu hoạch/độ khan hiếm nguồn cung tại tỉnh/huyện (VD: đầu vụ nghịch ít hàng `scarce`/`tight`, hoặc chín rộ `abundant`), ghi vào mảng `localSupplyOutlooks`. Nếu không có thông tin mới, để mảng rỗng `[]`.

### Bước 3: Tạo File Staging JSON & Chạy Engine Định lượng Nạp vào SQLite
1. Ghi dữ liệu đã chuẩn hóa theo schema [report-schema.ts](../../../src/lib/validation/report-schema.ts) vào `data/staging/report-YYYY-MM-DD.json`.
2. Chạy lệnh kiểm tra schema, tính toán Netback + Dự báo 3–5–7 ngày và nạp vào `data/durian.sqlite`:
```bash
npm run intel:ingest -- data/staging/report-YYYY-MM-DD.json
npm run intel:verify
```

### Bước 4: Kiểm tra Build & Xuất bản lên Vercel
```bash
npm run build
```
Sau khi xác nhận trang tĩnh render thành công và bạn duyệt nội dung trên localhost (`npm run dev`), commit file `data/durian.sqlite` + staging report rồi `git push` để Vercel tự động cập nhật bản tin ngày mới.

