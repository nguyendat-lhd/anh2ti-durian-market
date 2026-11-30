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

> **Nguyên tắc số 1: chỉ ghi con số mà bạn thực sự đọc được từ nguồn hôm nay.** Không có dữ liệu thì ghi "chưa có số liệu công khai", tuyệt đối không tự điền, không viết `rawSnippet` bằng lời của mình rồi gán cho một trang web. Các bản tin trước 17/11/2026 từng gán cho `jnmarket.net` / `jxsgsc.com` những báo giá theo giống mà hai trang này không hề công bố.

1. **Chợ Đầu Mối Trung Quốc (`CN`) — chạy script, không quét tay:**
   ```bash
   npm run intel:china -- YYYY-MM-DD --apply data/staging/report-YYYY-MM-DD.json
   ```
   - Gọi API công khai mà chính trang của chợ đang dùng:
     - **Gia Hưng (Chiết Giang)** — trang `http://jxzgsgzs.com/price.html` (tab 进口 → 榴莲类). Có giá bình quân **riêng** `榴莲（金枕）越南`, `榴莲（干尧）越南`, `榴莲（金枕）泰国` kèm sản lượng bán, **không tách loại A/B** (ghi `grade: "mixed"`). Đây là chuẩn tham chiếu chính của engine.
     - **Giang Nam (Quảng Châu)** — trang `https://www.jnmarket.net/fruitsvegetables/dailyprice/fruit`. Chỉ có **1 dòng gộp** `进口榴莲 泰国/越南` (min/bình quân/max), không tách giống.
     - `jxsgsc.com` chỉ có bài phân tích hằng tháng, không có giá ngày.
   - Bản tin ngày D dùng phiên **D-1** (chợ công bố tối hôm trước); biến động 3 ngày so với phiên ≈ D-4. Script tự viết `chinaPrices`, `chinaArrivalScore/Summary`, `thaiCompetitionScore/Summary` và citation tương ứng; snapshot lưu ở `data/staging/china-YYYY-MM-DD.json`.
   - Server Giang Nam thiếu chứng chỉ trung gian → npm script đã nạp `scripts/certs/sectigo-dv-r36.pem` (vẫn xác minh TLS đầy đủ, không tắt kiểm tra).
2. **Cửa khẩu & Kiểm dịch (`VN` / `CN`):** Chỉ ghi số liệu (lượng xe chờ, ùn ứ, tạm dừng) khi có **bài báo/thông cáo cụ thể có URL bài viết** trong ngày. Không dẫn trang chủ `langson.gov.vn` / `ppd.gov.vn` kèm số liệu tự suy ra. Không có tin → viết trung tính "chưa có số liệu công khai kiểm chứng được".
3. **Thị trường Thái Lan (`TH`):** Dùng giá & sản lượng `榴莲（金枕）泰国` tại Gia Hưng do `intel:china` cung cấp (Monthong Thái đang ~65–70 NDT/kg, không phải 38–45).
4. **Giá các Khu vực Việt Nam (`Miền Tây`, `Miền Đông`, `Tây Nguyên`) & Nguồn cung Địa phương (`Optional`):**
   ```bash
   npm run intel:vn -- YYYY-MM-DD     # sau ~08:30 sáng
   ```
   - Đọc bảng giá `banggianongsan.com` (cùng bộ dữ liệu với `giasaurieng.biz`; bài "Giá sầu riêng hôm nay" của Thương Trường chép lại các số này) → `data/staging/vn-prices-YYYY-MM-DD.json`, có giá cũ / giá mới / thay đổi theo ĐBSCL, Đắk Lắk, Gia Lai, Lâm Đồng. Script cảnh báo nếu trang chưa cập nhật ngày hôm nay.
   - Đối chiếu thêm ít nhất 1 nguồn độc lập: bài "Giá sầu riêng hôm nay DD/MM" của Doanh nghiệp & Hội nhập (`doanhnghiephoinhap.vn/thi-truong/gia-ca`, đăng ~07:30). Cẩn thận bài cùng tiêu đề của các năm trước (Thái A 100–200k là giá 2023–2025).
   - Nếu công cụ đọc web bị chặn ("Please wait while your request is being verified"), dùng `curl` với User-Agent trình duyệt hoặc Playwright headless, đừng kết luận là "không có dữ liệu".
   - **Quy tắc liên tục chuỗi giá:**
     - Giá vườn = giá kho − chênh lệch kho–vườn của **ngày trước** (từng dòng Min/Avg/Max), không trừ một con số cố định.
     - **Tây Nguyên neo theo Lâm Đồng.** Giá Đắk Lắk / Gia Lai chỉ đưa vào `seasonNote` và phần tóm tắt. Không có giá Lâm Đồng cho giống nào thì giữ số ngày trước, `changeVsPrevVnd: 0`.
     - `changeVsPrevVnd` = bình quân hôm nay − bình quân hôm qua. Sau khi ingest, so sánh với ngày trước bằng SQL (giá kho, mức thay đổi, giá vườn phải cùng chiều, cùng mức).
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
- Sau khi kiểm tra nhanh trên `http://localhost:3005` và `http://localhost:3005/lich-su`, commit `data/durian.sqlite` + `data/staging/` rồi `git push` — Vercel đã nối với GitHub nên tự build. Hằng ngày việc này do workflow `.github/workflows/daily-durian-intel.yml` chạy tự động lúc 8:47 sáng (prompt: `.agents/ci/daily-prompt.md`).
- Lưu ý `intel:fundamentals` luôn lấy thời tiết tính từ **thời điểm chạy**, không theo ngày truyền vào — chạy bù ngày cũ sẽ ra thời tiết của hôm nay.
