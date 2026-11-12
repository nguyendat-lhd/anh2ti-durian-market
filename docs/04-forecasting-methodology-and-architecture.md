# 04. Phương pháp Dự báo Khung Giá & Kiến trúc Triển khai Hệ thống

Tài liệu này quy định **nguyên tắc trung lập (chỉ dự báo giá, không khuyến nghị mua/bán)**, **phương pháp toán học tính khung giá dự báo 3–7 ngày tới** (tích hợp thời tiết 18 huyện trọng điểm và độ khan hiếm nguồn cung địa phương), và **kiến trúc kỹ thuật triển khai Giai đoạn 1 (`Antigravity Local Skill + Vercel + SQLite`)**.

---

## 1. Hai Nguyên tắc Nền tảng của Hệ thống

### 1.1. Nguyên tắc Trung lập Tuyệt đối: Chỉ Dự báo Giá — Không Khuyến nghị Mua hay Bán
Hệ thống **không đưa ra bất kỳ khuyến nghị hành động nào** kiểu *"Nên cắt bán ngay"*, *"Nên neo vườn chờ giá"* hay *"Vựa nên gom hàng"*, vì các lý do thực tế sau:
- Hệ thống không có thông số sinh học cụ thể của từng vườn (độ tuổi trái sau xổ nhụy, tình trạng đi đọt, kết cấu đất thoát nước hay giữ nước, sức khỏe cây) cũng như thỏa thuận đặt cọc riêng tại từng địa phương.
- Việc đưa ra lời khuyên cắt/giữ khi thiếu thông số thực tế tại vườn có thể gây thiệt hại cho người sản xuất hoặc tạo cảm giác thiên vị một phía.

$\Rightarrow$ **Đầu ra chuẩn của hệ thống:** Chỉ cung cấp **Khung giá dự báo khách quan (`Thận trọng – Cơ sở – Tích cực`)**, **Giá hòa vốn quy đổi từ chợ Trung Quốc ($P_{\text{Fair}}$)**, **Bảng thời tiết 18 huyện trọng điểm** và **Tình trạng nguồn cung ghi nhận được**, kèm đầy đủ nguồn dẫn để người nông dân và thương lái tự đánh giá và quyết định.

### 1.2. Tách bạch Vai trò giữa AI và Toán học
- **Vai trò của AI (Antigravity Skill):** Thu thập, dịch thuật và kiểm chứng chéo thông tin đa ngôn ngữ (Trung – Việt – Thái), trích xuất số liệu thô, chuẩn hóa tín hiệu thị trường và lưu lại bằng chứng gốc (`citations`).
- **Vai trò của Engine Định lượng (TypeScript Code):** Thực hiện **100% phép tính quy đổi đơn vị, tính giá hòa vốn Netback ($P_{\text{Fair}}$), tính trọng số thời tiết 18 huyện và xuất khung dự báo 3–5–7 ngày**. Không để mô hình ngôn ngữ tự suy đoán con số.

---

## 2. Phương pháp Tính Khung Dự báo Ngắn hạn (3 – 5 – 7 Ngày tới)

Hệ thống tính toán khung dự báo `[Kịch bản Thận trọng (Low) – Kịch bản Cơ sở (Base) – Kịch bản Tích cực (High)]` cho từng tổ hợp **`[Khu vực] × [Giống (Monthong/Ri6)] × [Phẩm cấp]`** dựa trên **5 nhóm biến số định lượng**:

### 2.1. Năm Lực Dẫn dắt Giá Ngắn hạn (5 Price Drivers)

1. **Lực kéo hội tụ từ Chợ Đầu Mối Trung Quốc ($\text{Signal}_{\text{China}}$ — Độ trễ truyền dẫn 48–72 giờ):**
   - Biến động giá sỉ tại chợ Giang Nam / Gia Hưng ngày $t$ thường truyền dẫn mạnh nhất về giá kho Việt Nam ở ngày $t+2$ đến $t+3$.
   - Kết hợp khoảng cách hội tụ $G_t = P_{\text{Fair}, t} - P_{\text{Vựa}, t}$ và xu hướng biến động giá chợ TQ trong 3 ngày gần nhất ($\Delta P_{\text{TQ}, 3d}$):
     $$\text{Signal}_{\text{China}} = \beta_1 \cdot G_t + \beta_2 \cdot \Delta P_{\text{TQ}, 3d}$$

2. **Áp lực Thông quan Cửa khẩu & Kiểm dịch ($\text{Signal}_{\text{Border}}$):**
   - Điểm hóa từ số lượng xe tồn bãi tại Hữu Nghị / Tân Thanh / Bắc Luân II / Kim Thành và mức độ kiểm hóa Cadimi, Vàng O của GACC (từ $-2$: ùn ứ nặng/luồng đỏ kéo dài $\rightarrow +1$: thông thoáng trong ngày).

3. **Áp lực Nguồn cung tại Chợ TQ & Đối thủ Thái Lan ($\text{Signal}_{\text{ExternalSupply}}$):**
   - Dựa trên lượng container mở bán mỗi sáng tại Giang Nam / Gia Hưng và tiến độ thu hoạch của Chanthaburi (T4–T6) hoặc Chumphon (T7–T10).

4. **Dự báo Nguồn cung Nội địa từng Địa phương ($\text{Signal}_{\text{LocalSupply}}$ — Tham số Optional):**
   - Phản ánh độ khan hiếm hoặc dư thừa nguồn cung ngay tại các tỉnh/huyện trọng điểm của vùng đó trong 7–14 ngày tới:
     - **Khi có dữ liệu cập nhật (`local_supply_outlook != null`):** Quy đổi trạng thái cung ứng và sản lượng dự kiến ra xung lực giá:
       - *Khan hiếm mạnh / Vét vườn cuối vụ / Mất mùa cục bộ (`scarce`):* $+1,5$ (tạo lực đỡ và đẩy giá thu mua tăng do các kho cạnh tranh gom hàng cho đủ cont).
       - *Nguồn cung thấp / Đầu vụ bói (`tight`):* $+0,75$.
       - *Nguồn cung ổn định (`normal`):* $0$.
       - *Vào cao điểm cắt rộ (`abundant`):* $-0,75$.
       - *Chín dồn ồ ạt nhiều huyện cùng lúc (`glut`):* $-1,5$ (áp lực giảm giá ngắn hạn do vượt công suất đóng gói/xe lạnh).
     - **Khi không có dữ liệu mới (`null`):** Hệ thống gán $\text{Signal}_{\text{LocalSupply}} = 0$ và **tự động chuẩn hóa lại tổng trọng số của các biến còn lại** để kết quả dự báo không bị nhiễu.

5. **Chỉ số Thời tiết Tổng hợp từ Lưới 18 Huyện Trọng điểm ($\text{Signal}_{\text{DistrictWeather}}$):**
   - Thay vì lấy 1 điểm duy nhất cho cả khu vực, hệ thống tính chỉ số mưa và độ ẩm của từng vùng $r$ bằng **trung bình có trọng số sản lượng** của các huyện $d \in D_r$ đang trong kỳ thu hoạch:
     $$W_{r} = \frac{\sum_{d \in D_r} \omega_d \cdot I_{\text{active}}(d) \cdot \text{WeatherScore}_d}{\sum_{d \in D_r} \omega_d \cdot I_{\text{active}}(d)}$$
   - Trong đó $\omega_d$ là trọng số sản lượng của huyện $d$ (ví dụ Krông Pắc `0.30`, Cai Lậy `0.32`), và $I_{\text{active}}(d)$ ưu tiên các huyện đang thực sự có sầu riêng thu hoạch ở tháng hiện tại (ví dụ tháng 11 tại Tây Nguyên thì vùng cao `Di Linh – Bảo Lâm` vẫn còn hàng cuối vụ, trong khi vùng thấp `Krông Pắc` đã thu xong).
   - Nếu các huyện trọng điểm đang thu hoạch xuất hiện mưa lớn kéo dài ($> 50\text{ mm}/3\text{ ngày}$), áp lực rủi ro chất lượng trái (sượng nước, nấm vỏ) làm thương lái mua dè dặt hơn và kéo rộng biên độ thận trọng.

---

### 2.2. Công thức Tổng hợp Khung Dự báo Ngày $t + k$ ($k \in \{3, 5, 7\}$)

$$\hat{P}_{\text{Base}, t+k} = P_{\text{Vựa}, t} + \gamma_k \cdot \sum_{i} \tilde{w}_i \cdot \text{Signal}_i$$

Trong đó $\tilde{w}_i$ là bộ trọng số chuẩn hóa linh hoạt:
- **Khi đầy đủ cả 5 nhóm biến (có dữ liệu cung ứng địa phương):**
  $$w_{\text{CN}} = 0.45,\quad w_{\text{LocalSupply}} = 0.18,\quad w_{\text{Border}} = 0.15,\quad w_{\text{ExtSupply}} = 0.12,\quad w_{\text{Weather}} = 0.10$$
- **Khi tham số cung ứng địa phương để trống (`Optional = null`):** Trọng số $0.18$ của `LocalSupply` được phân bổ tỷ lệ sang các biến quan sát được trực tiếp (`CN`, `Border`, `ExtSupply`, `Weather`).

**Tính Biên độ Khung giá Dự báo ($\pm \sigma_{t+k}$):**
$$\sigma_{t+k} = \max\left(\sigma_{\text{min}}, \sigma_{7d}\right) \times \sqrt{\frac{k}{3}} \times \left(1 + \lambda_{\text{border}} + \lambda_{\text{rain\_dispersion}}\right)$$

- **Kịch bản Thận trọng (Low):** $\hat{P}_{\text{Low}, t+k} = \hat{P}_{\text{Base}, t+k} - \sigma_{t+k}$
- **Kịch bản Cơ sở (Base):** $\hat{P}_{\text{Base}, t+k}$
- **Kịch bản Tích cực (High):** $\hat{P}_{\text{High}, t+k} = \hat{P}_{\text{Base}, t+k} + \sigma_{t+k}$

*(Lưu ý: $\lambda_{\text{rain\_dispersion}}$ phản ánh sự phân hóa thời tiết giữa các huyện trong cùng 1 vùng — nếu huyện nắng huyện mưa lớn đan xen, biên độ chênh lệch giá giữa các lô hàng đẹp/xấu trong vùng sẽ tự động nới rộng).*

---

## 3. Kiến trúc Kỹ thuật Giai đoạn 1 (`Local Antigravity Skill + Vercel + SQLite`)

Với tần suất **1 bản tin / 1 ngày**, hệ thống vận hành gọn nhẹ, chi phí **$0**, tốc độ tải tức thời trên mạng di động và lưu vết kiểm chứng đầy đủ:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ MÁY LOCAL CỦA BẠN (Chạy mỗi sáng 1 lần qua Antigravity Skill)          │
│                                                                         │
│  1. Script tự động (`scripts/fetch-fundamentals.ts`):                   │
│     - Quét thời tiết quá khứ & dự báo 7 ngày cho 18 HUYỆN trọng điểm    │
│       + 2 chợ đầu mối TQ qua Open-Meteo API                             │
│     - Cập nhật tỷ giá CNY/VND                                           │
│  2. Antigravity Skill (`durian-market-intel`):                          │
│     - Tìm kiếm & kiểm chéo giá Chợ Giang Nam/Gia Hưng, Cửa khẩu,       │
│       Thái Lan, Giá kho 3 vùng VN (Monthong + Ri6)                      │
│     - Ghi nhận thông tin sản lượng cung ứng địa phương (nếu có)         │
│     - Lưu đầy đủ nguồn dẫn gốc (`citations`)                            │
│  3. Quantitative Engine (`src/lib/engine/`):                            │
│     - Tính Netback Fair Value + Khung giá dự báo 3–5–7 ngày             │
│  4. Ghi vào SQLite (`data/durian.sqlite` qua Drizzle + @libsql/client)  │
│  5. Xem thử trên localhost -> `git commit & git push`                   │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Git Push (1 lần/ngày)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ VERCEL PRODUCTION (Next.js App Router + Embedded Read-Only SQLite)      │
│                                                                         │
│  - Đóng gói kèm `data/durian.sqlite` (qua `outputFileTracingIncludes`)  │
│  - Render Static / ISR siêu nhanh cho Nông dân & Thương lái             │
│  - Giao diện khách quan (Không khuyến nghị Mua/Bán):                    │
│    + Bảng giá hôm nay (3 Khu vực × Monthong & Ri6 × Loại A/B/Xô)       │
│    + Thước đo minh bạch: Giá Chợ TQ -> Chi phí Cont -> Giá Hòa Vốn Kho  │
│    + Biểu đồ Khung giá dự báo 3–5–7 ngày & Trạng thái cung ứng vùng     │
│    + Bản đồ/Bảng thời tiết mưa & độ ẩm chi tiết từng Huyện trong 18 điểm│
│    + Danh mục Nguồn dẫn gốc (Citations TQ - VN - Thái Lan)              │
└─────────────────────────────────────────────────────────────────────────┘
```

### Đường nâng cấp Database về sau (Zero-Rewrite Upgrade)
Sử dụng **`@libsql/client` + Drizzle ORM**:
- **Giai đoạn đầu:** `DATABASE_URL="file:./data/durian.sqlite"` đọc/ghi file cục bộ và deploy Read-Only lên Vercel.
- **Giai đoạn mở rộng:** Đổi 1 biến môi trường sang **Turso (Cloud SQLite trên Vercel Marketplace)** để cập nhật dữ liệu tức thời không cần chờ build lại hoặc nhận dữ liệu đóng góp từ cộng đồng vùng trồng mà không phải sửa lại câu truy vấn nào.

---

## 4. Lược đồ Cơ sở Dữ liệu SQLite Cập nhật (`Schema Overview`)

1. **`growing_districts`**: Danh mục chuẩn **18+ huyện trồng sầu riêng trọng điểm** (`code`, `name`, `province`, `region`, `lat`, `lon`, `acreage_ha`, `annual_tons_est`, `region_weight`, `main_harvest_months`).
2. **`daily_reports`**: Bản tin tổng hợp từng ngày (`report_date`, `cny_vnd_rate`, `border_status_score`, `border_summary`, `china_arrival_summary`, `market_headline`, `published_at`).
3. **`china_market_prices`**: Giá sỉ hàng ngày tại Giang Nam, Gia Hưng, Tân Phát Địa cho Monthong VN, Ri6 VN và Monthong Thái (`market_name`, `variety`, `origin`, `grade`, `price_cny_per_kg_min/avg/max`, `container_volume_note`).
4. **`regional_prices_vn`**: Giá thu mua thực tế tại kho & vườn ở **3 khu vực** (`mien_tay`, `mien_dong`, `tay_nguyen`) × **2 giống** (`monthong`, `ri6`) × **phẩm cấp** (`A`, `B`, `C_kem`), kèm giá hòa vốn quy đổi **`fair_value_vnd`** và chênh lệch **`spread_vnd`**.
5. **`local_supply_outlooks` *(Optional)*:** Dữ liệu dự báo/ước tính nguồn cung của từng khu vực hoặc tỉnh/huyện (`report_date`, `region`, `district_code` nullable, `variety` nullable, `harvest_stage`, `supply_condition`, `estimated_tons_note`, `harvested_pct`, `citation_id`).
6. **`district_weather_daily`**: Dữ liệu thời tiết hàng ngày của từng huyện trong **18 huyện trọng điểm** + 2 chợ TQ (`report_date`, `district_code`, `rain_past_3d_mm`, `rain_past_7d_mm`, `rain_next_5d_mm`, `heavy_rain_days_next_5d`, `avg_humidity_pct`, `temp_min_c`, `temp_max_c`).
7. **`cost_parameters`**: Bộ tham số chi phí 1 container 40RF theo từng khu vực (đóng gói, cước xe lạnh nội địa, thông quan, VAT 9%, hoa hồng sạp, tỷ lệ hao hụt, biên lợi nhuận định mức) để công khai bảng tính trên Web.
8. **`price_forecasts`**: Khung giá dự báo thuần túy `3 ngày`, `5 ngày`, `7 ngày` cho từng `[Khu vực × Giống × Phẩm cấp]` (`horizon_days`, `low_vnd`, `base_vnd`, `high_vnd`, `drivers_json`) — tuyệt đối không lưu khuyến nghị mua/bán, phục vụ hiển thị minh bạch và đối chiếu sai số lịch sử (*Backtesting*).
9. **`citations`**: Toàn bộ nguồn dẫn gốc (`source_name`, `country`, `tier`, `url`, `published_at`, `raw_snippet`, `summary_vi`) liên kết với số liệu giá và sản lượng trong ngày.
