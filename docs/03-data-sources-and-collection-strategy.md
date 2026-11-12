# 03. Chiến lược Thu thập Dữ liệu 5 Tầng & Quy tắc Kiểm chứng Nguồn

Để tạo ra một bản dự báo khách quan nhất vào mỗi sáng, hệ thống không phụ thuộc vào một nguồn đơn lẻ mà tổng hợp xuyên biên giới theo **Mô hình 5 Tầng Dữ liệu (5-Pillar Intelligence)**.

---

## 1. Phân bậc Độ tin cậy của Nguồn tin (Trust Tiers)

Mọi mẩu dữ liệu thu thập vào SQLite đều bắt buộc gắn nhãn cấp độ tin cậy:
- **Tier 1 (Chính thống / Niêm yết sàn chợ lớn — Trọng số cao nhất):** Cổng dữ liệu của các chợ đầu mối cấp quốc gia Trung Quốc/Thái Lan, cơ quan Hải quan (GACC), Bộ Nông nghiệp, Ban Quản lý Cửa khẩu, API thời tiết & tỷ giá chính thức.
- **Tier 2 (Báo chí Kinh tế Nông nghiệp & Hiệp hội Ngành hàng):** Báo Nông nghiệp VN, Vinafruit, các chuyên trang phân tích trái cây nhập khẩu uy tín tại Trung Quốc (`iFresh 亚果会`, `万果会`, `农财网`).
- **Tier 3 (Bảng giá Thực địa từ Vựa / Thương nhân — Cần kiểm chéo):** Bảng giá thu mua buổi sáng của các kho xuất khẩu lớn tại Tiền Giang, Đồng Nai, Đắk Lắk và báo giá mở cont của các sạp (`档口`) tại Giang Nam / Gia Hưng. **Chỉ được đưa vào tính toán khi khớp chéo tối thiểu $\ge 3$ nguồn độc lập.**

---

## 2. Danh mục Chi tiết 5 Tầng Nguồn Dữ liệu

### Tầng 1: Đầu cuối Chợ Đầu Mối Trung Quốc (Biến dẫn dắt — Leading Indicators)
*Mục tiêu: Nắm bắt giá mở thùng thực tế, tốc độ tiêu thụ ("chạy hàng" hay "tồn bãi") và đánh giá chất lượng hàng Việt hôm nay.*

| Nguồn dữ liệu | Phạm vi đại diện | Dữ liệu cần trích xuất | Từ khóa / Địa chỉ tra cứu chuẩn |
| :--- | :--- | :--- | :--- |
| **Chợ Đầu Mối Rau Quả Giang Nam – Quảng Châu** (`广州江南果菜批发市场`) | Trung tâm phân phối sầu riêng nhập khẩu lớn nhất Hoa Nam & toàn TQ | Chỉ số giá sỉ hàng ngày, giá mở thùng 15–18kg của `越南金枕` (Monthong VN), `越南干尧` (Ri6 VN), `泰国金枕` (Monthong Thái), số cont về bãi | `jnmarket.net`, truy vấn: `"江南市场" 越南金枕 干尧 价格 行情` |
| **Chợ Trái cây Gia Hưng / Hải Quảng Hưng – Chiết Giang** (`浙江嘉兴水果市场 / 海广兴`) | Trung tâm phân phối lớn nhất miền Đông TQ (Thượng Hải, Giang Tô, Chiết Giang) | Giá sỉ theo thùng/kg của Monthong VN, Ri6 VN và chênh lệch giá với hàng Thái Lan | Truy vấn: `"嘉兴水果市场" OR "海广兴" 榴莲 越南 金枕 干尧 行情` |
| **Chợ Đầu Mối Tân Phát Địa – Bắc Kinh** (`北京新发地`) & **Bộ Nông nghiệp TQ** | Phong vũ biểu khu vực Hoa Bắc & mặt bằng giá sỉ toàn quốc | Bảng giá thấp nhất – trung bình – cao nhất hàng ngày (đơn vị NDT/cân hoặc NDT/kg) | `xinfadi.com.cn`, `moa.gov.cn` |
| **Chuyên trang Ngành Trái cây TQ** (`iFresh 亚果会`, `万果会`, `生鲜传奇`) | Phân tích sâu chuỗi cung ứng & tâm lý thương nhân sỉ | Tỷ lệ khui thùng lỗi (`开盲盒` — sượng, non, nứt), tồn kho cont lạnh tại chợ | Truy vấn: `越南榴莲 到货量 走货 江南 嘉兴` |

> **Quy tắc chuẩn hóa đơn vị Trung Quốc:**
> - Trung Quốc thường báo giá theo **NDT/cân (`元/斤`, 1 cân TQ = 0,5 kg)** hoặc **NDT/thùng (`元/箱`)**.
> - Hệ thống bắt buộc quy đổi toàn bộ về **NDT/kg trái tịnh** trước khi đưa vào công thức:
>   - Nếu báo theo `元/斤`: $\text{NDT/kg} = \text{Giá (元/斤)} \times 2$.
>   - Nếu báo theo `元/箱` (thùng): $\text{NDT/kg} = \text{Giá thùng} / \text{Trọng lượng trái tịnh của quy cách thùng đó}$ (ví dụ thùng A6 đóng 16,5 – 17,5 kg tịnh).

---

### Tầng 2: Cửa khẩu, Hải quan GACC & Logistics Biên mậu
*Mục tiêu: Phát hiện sớm các điểm nghẽn thông quan hoặc rủi ro kiểm dịch làm tăng chi phí và hao hụt.*

| Nguồn dữ liệu | Dữ liệu cần trích xuất | Tác động lên mô hình dự báo |
| :--- | :--- | :--- |
| **BQL Khu kinh tế cửa khẩu Đồng Đăng – Lạng Sơn** & Sở Công Thương Lạng Sơn / Lào Cai / Quảng Ninh | Số lượng xe nông sản thông quan trong ngày và số xe tồn bãi tại **Hữu Nghị, Tân Thanh, Kim Thành, Bắc Luân II** | Nếu lượng xe tồn tăng liên tiếp > 2 ngày $\rightarrow$ tăng hệ số hao hụt $\alpha_{\text{loss}}$ và báo hiệu áp lực giảm giá vựa trong 24–48h tới |
| **Tổng cục Hải quan Trung Quốc (`GACC` - `customs.gov.cn`)** & **Cục Bảo vệ Thực vật VN (`ppd.gov.vn`)** | Thông báo cập nhật danh sách mã số vùng trồng/đóng gói, quy định kiểm tra **Cadimi, Vàng O**, tỷ lệ kiểm hóa luồng đỏ | Tin tức kiểm dịch siết chặt tạo cú sốc giảm giá ngắn hạn hoặc phân hóa mạnh giữa vùng đất sạch và vùng bị cảnh báo |
| **Báo giá vận tải lạnh nội địa & đường biển** | Biến động cước xe cont lạnh 40RF/45RF Bắc – Nam và lịch tàu lạnh đi cảng Khâm Châu / Nam Sa | Điều chỉnh biến chi phí $C_{\text{truck\_VN}}$ trong công thức Netback |

---

### Tầng 3: Thị trường Đối thủ Cạnh tranh (Thái Lan)
*Mục tiêu: Đo lường áp lực nguồn cung thay thế trực tiếp đối với Monthong Việt Nam.*

| Nguồn dữ liệu | Dữ liệu cần trích xuất | Ý nghĩa phân tích |
| :--- | :--- | :--- |
| **Chợ Đầu Mối `Talaad Thai` (`talaadthai.com`)** & **`Simummuang Market`** | Giá sỉ hàng ngày (THB/kg) của Monthong (`หมอนทอง`) theo cỡ lớn/trung/nhỏ | Nếu giá sỉ nội địa Thái Lan giảm sâu (do Chanthaburi hoặc Chumphon vào đỉnh thu hoạch), hàng Thái giá rẻ sẽ tràn sang TQ sau 3–5 ngày, tạo trần cản giá đối với Monthong VN |
| **Văn phòng Kinh tế Nông nghiệp Thái Lan (OAE)** & Bộ Nông nghiệp Thái Lan (MOAC) | Tiến độ thu hoạch (% sản lượng đã cắt) tại miền Đông (T4–T6) và miền Nam (T7–T10), quy định độ khô tối thiểu (32% đối với Monthong Thái) | Đánh giá khi nào đối thủ bước vào giai đoạn "vét vụ" để dự báo nhịp phục hồi giá cho sầu riêng Việt Nam |

---

### Tầng 4: Giá Thu mua Nội địa & Sản lượng Cung ứng Địa phương (3 Khu vực × 2 Giống)
*Mục tiêu: Ghi nhận mặt bằng giá giao dịch thực tế mỗi sáng VÀ ước tính độ dồi dào/khan hiếm nguồn cung từ từng vùng trồng.*

#### 4.1. Nguồn Giá Thu mua Hàng ngày
- **3 Khu vực theo dõi cố định:** Miền Tây, Miền Đông, Tây Nguyên (tập trung Monthong & Ri6).
- **Nguồn thu thập:**
  - Chuyên mục thị trường nông sản của Báo Nông nghiệp Việt Nam (`nongnghiep.vn`), Báo Công Thương, Đài PT-TH các tỉnh vùng trồng, Hiệp hội Rau quả VN (`Vinafruit`).
  - Các trang tổng hợp giá nông sản hàng ngày và bảng niêm yết giá thu mua sáng sớm (6h30 – 8h30) từ hệ thống các kho đóng gói xuất khẩu lớn.

#### 4.2. Tham số Dự báo Sản lượng Cung ứng Địa phương (`local_supply_outlook` — Optional)
Nguồn cung nội địa quyết định rất mạnh đến độ co giãn của giá: khi một thủ phủ lớn bước vào giai đoạn **vét vụ / khan hiếm** (hoặc mất mùa cục bộ do rụng bông, sốc nhiệt, xâm nhập mặn), các vựa buộc phải đẩy giá thu mua cao hơn mặt bằng chung để gom đủ cont giao hợp đồng. Ngược lại, khi nhiều huyện lớn xổ nhụy cùng lứa dẫn tới **chín rộ đồng loạt**, áp lực dồn hàng sẽ kéo giá xuống.

- **Tính chất dữ liệu:** **Không bắt buộc hàng ngày (`Optional`)** — vì số liệu sản lượng địa phương thường cập nhật theo tuần/đợt thu hoạch chứ không nhảy từng ngày như bảng giá. Khi có thông tin mới, hệ thống đưa vào mô hình; khi không có, hệ thống giữ trạng thái trung tính.
- **Nguồn thu thập:**
  - Báo cáo tiến độ mùa vụ của **Sở Nông nghiệp & Môi trường / Chi cục Trồng trọt & BVTV** các tỉnh Tiền Giang, Bến Tre, Đồng Nai, Bình Phước, Đắk Lắk, Lâm Đồng (thường công bố tổng sản lượng dự kiến của vụ và % diện tích đã thu hoạch).
  - Khảo sát/tin tức từ Hiệp hội Sầu riêng tỉnh (như Hiệp hội Sầu riêng Đắk Lắk), các HTX lớn về lịch cắt rộ của từng trà bông (cơi 1, cơi 2, cơi 3).
- **Các chỉ số thu thập (nếu có):**
  - `harvest_stage`: Giai đoạn mùa vụ của huyện/tỉnh (`off_season` Trái vụ / Chưa vào vụ | `early_harvest` Đầu vụ bói | `peak_harvest` Chính vụ rộ | `tail_harvest` Cuối vụ / Vét vườn).
  - `supply_condition`: Trạng thái nguồn cung thực tế (`scarce` Khan hiếm mạnh | `tight` Nguồn cung ít | `normal` Bình thường | `abundant` Hàng dồi dào | `glut` Rộ ồ ạt / Dồn ứ).
  - `estimated_output_tons` / `harvested_pct` *(tùy chọn)*: Sản lượng ước tính còn lại trên cây hoặc % diện tích đã cắt xong.

---

### Tầng 5: Biến số Vĩ mô & Lưới Thời tiết Vi khí hậu Cấp Huyện (18 Huyện Trọng điểm)
*Mục tiêu: Đo lường chính xác thời tiết tại đúng các "túi sản lượng" sầu riêng lớn nhất cả nước thay vì chỉ lấy 1 điểm đại diện cho cả vùng rộng lớn.*

#### 5.1. Tỷ giá `CNY/VND`
Theo dõi tỷ giá ngân hàng và biên độ thanh toán biên mậu hàng ngày. Nhân dân tệ biến động $\pm 2\%$ tương đương dịch chuyển $\sim 2.500 - 3.000\text{ đ/kg}$ trần giá thu mua sầu riêng loại A.

#### 5.2. Lưới Thời tiết 18 Huyện/Thị có Sản lượng Sầu riêng Lớn nhất (District Weather Grid)
Do đặc thù mưa giông cục bộ ở Nam Bộ và sự phân tầng độ cao rất mạnh ở Tây Nguyên (ví dụ Krông Pắc nắng nhưng Di Linh – Bảo Lâm mưa dầm), hệ thống chia nhỏ việc quét dữ liệu thời tiết tự động qua **Open-Meteo Multi-Location API** (gộp 18 tọa độ trong 1 truy vấn duy nhất mỗi sáng) cho **18 địa bàn trọng điểm**:

| Khu vực | Tỉnh | Huyện / Thị xã trọng điểm | Quy mô vùng trồng tham chiếu | Tọa độ GPS (`Lat, Lon`) | Trọng số vùng |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **Miền Tây** | Tiền Giang | **1. Cai Lậy (Huyện & TX)** | Thủ phủ lớn nhất ĐBSCL (cù lao Ngũ Hiệp, Tam Bình; tỉnh ~22.000 ha, >300.000 tấn) | `10.40, 106.12` | `0.32` |
| **Miền Tây** | Tiền Giang | **2. Cái Bè** | Vùng chuyên canh lớn thứ 2 Tiền Giang | `10.35, 105.94` | `0.24` |
| **Miền Tây** | Bến Tre | **3. Chợ Lách** | Thủ phủ sầu riêng Cái Mơn & cây giống (tỉnh ~6.000 ha, ~70.000 tấn) | `10.26, 106.13` | `0.15` |
| **Miền Tây** | Tiền Giang / Bến Tre | **4. Châu Thành (Sông Tiền)** | Cụm vùng trồng ven sông Tiền mở rộng mạnh | `10.30, 106.30` | `0.11` |
| **Miền Tây** | Vĩnh Long | **5. Vũng Liêm – Long Hồ** | Cụm cù lao chuyên canh Ri6 & Monthong nghịch vụ | `10.15, 106.18` | `0.10` |
| **Miền Tây** | Cần Thơ | **6. Phong Điền** | Vùng trồng tập trung phía Tây sông Hậu | `9.99, 105.67` | `0.08` |
| **Miền Đông** | Đồng Nai | **7. TP. Long Khánh** | Trung tâm sầu riêng đất đỏ Đông Nam Bộ (tỉnh ~12.500 ha, ~115.000 tấn) | `10.93, 107.24` | `0.22` |
| **Miền Đông** | Đồng Nai | **8. Xuân Lộc – Cẩm Mỹ** | Vùng chuyên canh quy mô lớn giáp Bình Thuận / BR-VT | `10.88, 107.41` | `0.20` |
| **Miền Đông** | Đồng Nai | **9. Tân Phú** | Vùng trồng lớn cửa ngõ lên Nam Tây Nguyên | `11.27, 107.43` | `0.14` |
| **Miền Đông** | Bình Phước | **10. Bù Đăng** | Vùng diện tích lớn nhất Bình Phước (tỉnh ~6.500 ha) | `11.81, 107.25` | `0.14` |
| **Miền Đông** | Bình Phước | **11. Lộc Ninh – Phú Riềng** | Cụm trang trại quy mô lớn có nhiều mã vùng trồng GACC | `11.83, 106.59` | `0.10` |
| **Miền Đông*** | Lâm Đồng (dưới) | **12. Đạ Huoai** | "Thủ phủ sầu riêng" chân đèo Bảo Lộc, thu hoạch sớm cùng nhịp Miền Đông (T4–T6) | `11.40, 107.63` | `0.20` |
| **Tây Nguyên** | Đắk Lắk | **13. Krông Pắc** | Thủ phủ lớn nhất cả nước (tỉnh Đắk Lắk ~35.000 ha, >300.000 tấn) | `12.70, 108.38` | `0.30` |
| **Tây Nguyên** | Đắk Lắk | **14. Cư M'gar** | Vùng chuyên canh xuất khẩu trọng điểm thứ 2 Đắk Lắk | `12.86, 108.08` | `0.18` |
| **Tây Nguyên** | Đắk Lắk | **15. Krông Năng – Buôn Hồ** | Vùng chín muộn hơn Krông Pắc 2–3 tuần | `12.96, 108.35` | `0.15` |
| **Tây Nguyên** | Lâm Đồng (cao) | **16. Di Linh – Bảo Lâm** | Vùng cao Lâm Đồng (tỉnh ~25.500 ha, ~190.000 tấn), chín muộn T9–T11 | `11.58, 108.07` | `0.17` |
| **Tây Nguyên** | Gia Lai | **17. Chư Prông – Chư Sê** | Vùng chuyên canh đất bazan lớn của Gia Lai | `13.65, 107.95` | `0.10` |
| **Tây Nguyên** | Đắk Nông | **18. Đắk R'Lấp – Gia Nghĩa** | Cụm vùng trồng lớn phía Nam Tây Nguyên | `11.99, 107.55` | `0.10` |

*(Ngoài 18 huyện trồng tại Việt Nam, script kiểm tra thêm 2 điểm chợ tiêu thụ Trung Quốc là **Quảng Châu** `23.13, 113.26` và **Gia Hưng** `30.75, 120.75` để ghi nhận mưa bão/đợt rét đậm ảnh hưởng sức tiêu thụ).*

- **Chỉ số trích xuất cho từng huyện:** Lượng mưa tích lũy 3 ngày & 7 ngày qua (`mm`), dự báo tổng lượng mưa 5 ngày tới (`mm`), số ngày mưa lớn ($> 20\text{ mm/ngày}$), độ ẩm trung bình và biên độ nhiệt ngày – đêm.

---

## 3. Quy tắc Chống Nhiễu & Chuẩn Lưu trữ Dẫn chứng (`Citation Standard`)

### 3.1. Bộ lọc Chống Thao túng Giá Nội địa (Anti-Manipulation Filter)
1. **Quy tắc $\ge 3$ nguồn:** Mức giá đại diện của mỗi vùng chỉ được xác nhận khi đối chiếu tối thiểu 3 điểm báo giá/bản tin độc lập trong ngày.
2. **Cắt bỏ ngoại lai (Outlier Rejection):** Nếu một kho tung giá cao vọt bất thường (+10.000 đ/kg so với mặt bằng chung và vượt xa cả giá hòa vốn $P_{\text{Fair}}$ bên Trung Quốc) mà không có lý do hợp lý, hệ thống gắn cờ nghi vấn *"Giá câu vườn / Chưa xác thực giao dịch"* và loại khỏi trung vị vùng.
3. **Phân biệt rõ "Giá tại Kho" vs "Giá cắt Xô tại Vườn":** Luôn hiển thị tách biệt hai khái niệm này (chênh nhau từ 5.000 – 25.000 đ/kg tùy cắt lựa hay cắt xô) để nông dân không bị nhầm lẫn.

### 3.2. Cấu trúc Dẫn chứng Bắt buộc (`Citation Record`)
Mọi bản tin tổng hợp hàng ngày lưu vào SQLite đều phải đính kèm danh sách `citations` có cấu trúc:
- `source_name`: Tên đơn vị/chợ/tờ báo (VD: *Chợ đầu mối Giang Nam Quảng Châu*, *Báo Nông nghiệp VN*).
- `source_country`: `CN` | `VN` | `TH` | `GLOBAL`.
- `source_tier`: `1` | `2` | `3`.
- `url`: Đường dẫn gốc tới bài viết/bảng giá công bố.
- `published_at` & `fetched_at`: Thời điểm nguồn đăng tải và thời điểm hệ thống thu thập.
- `raw_snippet`: Trích đoạn nguyên văn số liệu gốc (giữ nguyên cả tiếng Trung/Thái kèm bản dịch tiếng Việt) để bất kỳ người mua hay người bán nào cũng có thể bấm vào kiểm chứng lại.

