# 02. Bóc tách Chi phí Chuyến hàng & Mô hình Định giá Ngược (Netback Pricing)

Để cả **bên mua (vựa đóng gói)** lẫn **bên bán (nông dân)** có góc nhìn khách quan, hệ thống công khai toàn bộ cấu trúc chi phí của **1 container lạnh xuất khẩu chính ngạch** và sử dụng phương pháp **Định giá ngược từ thị trường tiêu thụ về nơi sản xuất (Export Parity / Netback Pricing)**.

---

## 1. Quy chuẩn Kỹ thuật của 1 Chuyến Hàng Tiêu chuẩn

- **Phương tiện vận chuyển:** Container lạnh **40 feet High Cube Reefer (40HR/40RF)** hoặc **45RF**.
- **Chế độ bảo quản sầu riêng tươi:** Hạ nhiệt độ ruột trái trước khi đóng hàng (*pre-cooling*), duy trì nhiệt độ chạy cont **13°C – 15°C**, mở cửa thông gió (*ventilation*) khoảng **35%**.
- **Quy cách đóng thùng:**
  - Tổng trọng lượng hàng cả bì (*Gross Weight*): **~19,5 – 20,5 tấn/cont**.
  - Số lượng thùng carton chịu lực (loại ~16 – 18 kg tịnh/thùng, vỏ thùng nặng ~1,5 – 1,8 kg): **~980 – 1.050 thùng/cont**.
  - **Trọng lượng trái sầu riêng tịnh thực tế (*Net Fruit Weight* lúc xuất kho VN):** Trung bình **17.500 – 18.000 kg/cont** (lấy mốc chuẩn **17.800 kg** để quy đổi đơn giá đ/kg).
- **Tổng thời gian hành trình (Door-to-Market):** Tiêu chuẩn **5 – 7 ngày** từ lúc cắt tại vườn VN đến lúc mở cont tại chợ Giang Nam (Quảng Châu) hoặc 6 – 8 ngày nếu đi chợ Gia Hưng (Chiết Giang).

---

## 2. Bảng Bóc tách Chi phí Thực tế (Từ Kho 3 Vùng VN → Chợ Giang Nam, Quảng Châu)

| STT | Hạng mục chi phí | Chi phí ước tính / Cont 40RF | Quy đổi / kg trái tịnh | Ghi chú & Cơ sở thực tế ngành |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Đóng gói, Vật tư & Nhân công tại kho VN** | 95 – 140 triệu VNĐ | **5.500 – 7.800 đ/kg** | Thùng carton 5–7 lớp chống ẩm (~45–70 tr), xốp lưới, tem truy xuất, xử lý nấm/làm mát *pre-cooling*, nhân công phân loại – đóng thùng (~45–70 tr). |
| **2** | **Cước xe Cont lạnh nội địa lên Hữu Nghị (Lạng Sơn)** | *Theo từng vùng:* | *Theo từng vùng:* | Chạy xuyên Việt cắm điện lạnh liên tục (cao điểm vụ có thể tăng +10–15%): |
| 2a | • *Tuyến Tây Nguyên (Đắk Lắk → Lạng Sơn)* | 80 – 95 triệu VNĐ | **4.500 – 5.400 đ/kg** | Quãng đường ngắn nhất trong 3 vùng trọng điểm. |
| 2b | • *Tuyến Miền Đông (Đồng Nai / Bình Phước → Lạng Sơn)* | 90 – 105 triệu VNĐ | **5.100 – 6.000 đ/kg** | Quãng đường trung bình. |
| 2c | • *Tuyến Miền Tây (Tiền Giang / Bến Tre → Lạng Sơn)* | 100 – 115 triệu VNĐ | **5.700 – 6.500 đ/kg** | Quãng đường xa nhất (~1.850 km). |
| **3** | **Thông quan 2 đầu, Kiểm nghiệm & Xe lạnh nội địa TQ** | 55 – 85 triệu VNĐ | **3.100 – 4.800 đ/kg** | Mở tờ khai, C/O Form E, kiểm dịch thực vật, test phòng lab **Cadimi & Vàng O** (2–5 tr), phí bến bãi cắm điện cửa khẩu (5–10 tr) + cước sang tải/xe lạnh Bằng Tường → Quảng Châu (~1.500 – 2.200 USD). *(Nếu đi xa tới Gia Hưng – Chiết Giang cộng thêm ~1.500 – 2.000 đ/kg).* |
| **4** | **Thuế Nhập khẩu & Thuế GTGT (VAT) tại Trung Quốc** | 0% NK + **9% VAT** | **~5.500 – 7.500 đ/kg** | Nhờ C/O Form E (Hiệp định ACFTA), **thuế nhập khẩu = 0%**. Hải quan TQ thu **9% thuế GTGT (增值税)** đối với nông sản tươi trên giá trị khai báo hải quan CIF. |
| **5** | **Phí落地 tại Chợ Đầu Mối TQ (`入场费` + `档口佣金`)** | Phí cổng + **3%–5%** doanh thu | **~800–1.100 đ/kg + 4% giá bán** | Phí vào cổng chợ Giang Nam, bốc xếp, cân điện tử, xe trung chuyển nhỏ vào sạp (`倒短费`) + **Hoa hồng đại lý sạp bán hộ (`档口代销佣金` thông lệ 3% – 5%)**. |
| **6** | **Hao hụt ngót nước & Rủi ro trái dạt trên đường** | **5% – 8%** sản lượng | Khấu trừ tỷ lệ thu hồi | Quạt lạnh cont thông gió làm sầu ngót nước tự nhiên **3% – 4%** sau 6 ngày + tỷ lệ trái chín nứt/sượng dạt **2% – 4%** *(nếu kẹt biên hoặc mưa dầm có thể vọt lên 8% – 12%)*. |
| **7** | **Biên lợi nhuận & Dự phòng rủi ro của Vựa đóng gói** | 90 – 140 triệu VNĐ | **5.000 – 8.000 đ/kg** | Chi phí vốn ứng trước (3–4 tỷ đồng/cont), hao phí quản lý mã đóng gói và phần bù rủi ro biến động giá trong 5–7 ngày hàng lênh đênh trên đường. |

> **Lưu ý về cấu hình hệ thống:** Toàn bộ các tham số chi phí trên được thiết kế thành bảng cấu hình (`cost_parameters`) theo từng vùng trong cơ sở dữ liệu, cho phép cập nhật tức thời khi giá cước xe lạnh mùa cao điểm hoặc chi phí xét nghiệm thay đổi.

---

## 3. Công thức Toán học Định giá Ngược (Netback Fair Value)

Gọi $P_{\text{TQ}}$ là giá bán sỉ thực tế tại chợ đầu mối Trung Quốc (quy đổi ra **NDT/kg trái tịnh**, sau khi đã trừ trọng lượng vỏ thùng carton nếu giá niêm yết theo thùng). Mức **Giá Thu Mua Hợp Lý Tại Kho VN ($P_{\text{Fair}}$)** cho từng vùng $r \in \{\text{Miền Tây}, \text{Miền Đông}, \text{Tây Nguyên}\}$ được tính bằng công thức:

$$R_{\text{Net, TQ}} = P_{\text{TQ}} \times E_{\text{CNY/VND}} \times (1 - c_{\text{stall}}) - C_{\text{market\_entry}}$$

$$P_{\text{Fair}, r} = \frac{R_{\text{Net, TQ}}}{1 + \alpha_{\text{loss}}} - \left( T_{\text{VAT}} + C_{\text{truck\_VN}, r} + C_{\text{border\_CN}} + C_{\text{pack\_lab}} + M_{\text{warehouse}} \right)$$

**Giải thích các biến số:**
- $E_{\text{CNY/VND}}$: Tỷ giá quy đổi Nhân dân tệ sang VNĐ trong ngày.
- $c_{\text{stall}}$: Tỷ lệ hoa hồng sạp chợ đầu mối TQ ($3\% - 5\%$, mặc định $4\%$).
- $C_{\text{market\_entry}}$: Phí vào cổng chợ, bốc xếp, sang xe nhỏ tại TQ (quy ra đ/kg).
- $\alpha_{\text{loss}}$: Tổng tỷ lệ hao hụt ngót cân tự nhiên + dạt phẩm cấp trên đường ($5\% - 8\%$).
- $T_{\text{VAT}}$: Thuế GTGT nhập khẩu nông sản $9\%$ nộp tại hải quan Trung Quốc (quy ra đ/kg).
- $C_{\text{truck\_VN}, r}$: Cước xe cont lạnh từ vùng trồng $r$ lên cửa khẩu phía Bắc.
- $C_{\text{border\_CN}}$: Chi phí thông quan 2 đầu + xe lạnh từ biên giới tới chợ đầu mối TQ.
- $C_{\text{pack\_lab}}$: Chi phí đóng gói, thùng carton, nhân công, xử lý nấm và xét nghiệm Cadimi/Vàng O.
- $M_{\text{warehouse}}$: Biên lợi nhuận định mức hợp lý của vựa đóng gói.

*(Từ $P_{\text{Fair, Kho VN}}$, để suy ra **Giá Cắt Tại Vườn ($P_{\text{Farmgate}}$)**, thông thường trừ thêm khoảng **3.000 – 5.000 đ/kg** công cắt, xe trung chuyển từ vườn về kho và tỷ lệ dạt lựa đầu vào tại vựa).*

---

## 4. Kiểm chứng Thực tế (Sanity Check số liệu Tháng 11/2026)

Đối chiếu công thức trên với dữ liệu thị trường thực tế giữa tháng 11/2026 đối với **Monthong Việt Nam Loại A** tuyến **Miền Tây (Tiền Giang) → Hữu Nghị → Chợ Giang Nam (Quảng Châu)**:

- **Đầu vào tại Chợ Giang Nam:** Giá sỉ Monthong VN Loại A dao động $17,5 - 19,5\text{ NDT/cân}$ $\approx \mathbf{38\text{ NDT/kg}}$.
- **Tỷ giá tham chiếu:** $1\text{ NDT} = 3.550\text{ VNĐ}$ $\Rightarrow$ Giá bán gộp tại sạp = $38 \times 3.550 = \mathbf{134.900\text{ đ/kg}}$.
- **Bước 1 — Doanh thu ròng tại sạp ($R_{\text{Net, TQ}}$):**
  - Trừ hoa hồng sạp $4\%$ ($-5.396\text{ đ}$) và phí vào chợ/bốc xếp ($-900\text{ đ}$) $\Rightarrow \mathbf{128.604\text{ đ/kg}}$.
- **Bước 2 — Điều chỉnh hao hụt ngót cân & dạt ($6\%$):**
  - $128.604 / 1,06 = \mathbf{121.325\text{ đ/kg}}$ (tính trên mỗi kg lúc cân tại kho Tiền Giang).
- **Bước 3 — Khấu trừ toàn bộ chi phí chuỗi cung ứng tuyến Miền Tây:**
  - Thuế VAT $9\%$ nhập khẩu nông sản TQ: $-6.500\text{ đ/kg}$
  - Cước cont lạnh Tiền Giang → Hữu Nghị ($6.100\text{ đ}$) + Thông quan & xe lạnh sang Quảng Châu ($3.700\text{ đ}$): $-9.800\text{ đ/kg}$
  - Đóng gói, thùng carton, nhân công & test Cadimi/Vàng O: $-6.800\text{ đ/kg}$
  - Biên lợi nhuận & dự phòng rủi ro kho đóng gói: $-6.000\text{ đ/kg}$
- **Kết quả $P_{\text{Fair, Kho Tiền Giang}}$:**
  $$121.325 - (6.500 + 9.800 + 6.800 + 6.000) = \mathbf{92.225\text{ đ/kg}}$$

> **Kết luận kiểm chứng:** Con số **$92.225\text{ đ/kg}$** khớp chính xác với mặt bằng giá thu mua thực tế tại các kho khu vực Miền Tây trong cùng thời điểm (**$90.000 - 95.000\text{ đ/kg}$**). Điều này chứng minh mô hình Netback hoàn toàn đủ độ tin cậy để làm thước đo chuẩn khách quan.

---

## 5. Cách Diễn giải Khách quan Chỉ số Chênh lệch ($\text{Spread}$)

Hệ thống hiển thị trung lập chỉ số chênh lệch **$\text{Spread} = P_{\text{Vựa Thực Tế}} - P_{\text{Fair}}$** (không đưa ra lời khuyên mua hay bán):

1. **Vùng Cân bằng ($\lvert\text{Spread}\rvert \le 4.000\text{ đ/kg}$):** Giá thu mua tại kho nội địa đang phản ánh sát mặt bằng giá bán sỉ tại chợ Trung Quốc sau khi trừ chi phí chuỗi cung ứng tiêu chuẩn.
2. **Vùng Chiết khấu Cao ($P_{\text{Vựa Thực Tế}} < P_{\text{Fair}} - 5.000\text{ đ/kg}$):** Giá kho nội địa đang thấp hơn mức quy đổi lý thuyết từ Trung Quốc. Trạng thái này thường xuất hiện khi rủi ro vận chuyển tăng (ùn ứ cửa khẩu, mưa nhiều làm tăng tỷ lệ hao hụt $\alpha_{\text{loss}}$) hoặc khi nguồn cung nội địa dồi dào hơn công suất đóng cont trong ngắn hạn.
3. **Vùng Cạnh tranh Gom hàng ($P_{\text{Vựa Thực Tế}} > P_{\text{Fair}} + 4.000\text{ đ/kg}$):** Các kho đóng gói đang chấp nhận thu hẹp biên lợi nhuận định mức để cạnh tranh gom sản lượng (thường xảy ra khi nguồn cung tại địa phương khan hiếm/vét vụ hoặc các kho cần đóng đủ cont theo hợp đồng đã ký).

