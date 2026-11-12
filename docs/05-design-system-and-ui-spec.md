# 05. Quy chuẩn Thiết kế Giao diện & Design System (Đồng bộ `anh2ti.com`)

Tài liệu này trích xuất trực tiếp các quy chuẩn giao diện, bảng màu thương hiệu, typography, linh kiện UI và bố cục từ mã nguồn cổng chính **`anh2ti-portal` (`/Users/nguyendat/Code/work/anh2ti/anh2ti-portal`)**, đảm bảo chuyên trang **Dự báo Giá Sầu Riêng (`anh2ti-durian-market`)** đồng nhất 100% nhận diện hệ sinh thái **Anh 2 Tí**.

---

## 1. Đồng bộ Nền tảng Công nghệ Giao diện (Frontend Stack)

Để dễ dàng chia sẻ component và bảo trì chung với `anh2ti-portal`, dự án sử dụng cùng thế hệ công nghệ:
- **Framework:** `Next.js 16.x` (App Router) + `React 19.x` + `TypeScript 5`.
- **Styling:** `Tailwind CSS v4` (`@import "tailwindcss";` với cấu hình `@theme` và `@utility` trực tiếp trong `src/app/globals.css`).
- **Bộ Icon:** `@heroicons/react` (`24/solid` & `24/outline`) kết hợp bộ icon thương hiệu tùy chỉnh `src/components/ui/Icons.tsx`.
- **Tài nguyên Thương hiệu dùng chung (`public/`):** Kế thừa trực tiếp bộ nhận diện từ `anh2ti-portal/public/`:
  - Logo tròn có nền: `logo-anh2ti-backgound.webp`
  - Logo ngang & biểu tượng: `logo-ngang-anh2ti.webp`, `logo-anh2ti.png`, `trai-sau-rieng.png`, `favicon.ico`

---

## 2. Bảng Màu Thương hiệu & Token Ngữ nghĩa (`@theme`)

Bảng màu gốc của **Anh 2 Tí** lấy cảm hứng tự nhiên từ chính trái sầu riêng (Xanh vỏ gai – Vàng múi sầu – Kem miệt vườn – Đỏ nhấn), cực kỳ phù hợp cho chuyên trang dữ liệu thị trường sầu riêng:

```css
@import "tailwindcss";

@theme {
  --color-primary: #2B4A21;         /* Xanh Vỏ Sầu Riêng — Màu chủ đạo, Header Banner, Tab Active, đường dự báo chính */
  --color-primary-hover: #1D3316;   /* Xanh Đậm khi Hover */
  --color-secondary: #DEAA21;       /* Vàng Cơm Sầu Riêng — Điểm nhấn thương hiệu, CTA, đường Giá Hòa Vốn TQ (Fair Value) */
  --color-secondary-hover: #C2941D; /* Vàng Đậm khi Hover */
  --color-cream: #F2F4DE;           /* Kem Miệt Vườn — Nền tổng thể toàn trang (Body Background) */
  --color-dark: #1C2915;            /* Đậm Rừng Sầu — Màu chữ tiêu đề chính, nền Footer & khối phân tích sâu */
  --color-accent: #9F2038;          /* Đỏ Mận Nhấn — Giá nổi bật, biến động giảm hoặc cảnh báo mưa lớn/kiểm dịch */
}
```

### Quy ước Màu sắc Biểu diễn Dữ liệu Trung lập (Không mang hàm ý Khuyến nghị Mua/Bán)
- **Nền trang (`bg-cream` `#F2F4DE`) + Thẻ nội dung (`bg-white`):** Tạo độ tương phản dịu mắt khi nông dân hoặc thương lái xem điện thoại ngoài trời nắng mà không bị chói lóa như nền trắng tinh toàn phần.
- **Đường Giá Thu Mua Thực Tế tại Kho VN:** Xanh chủ đạo `#2B4A21` (nét liền đậm).
- **Đường Giá Hòa Vốn Quy Đổi từ Chợ TQ ($P_{\text{Fair}}$):** Vàng sầu riêng `#DEAA21` (nét đứt có chấm tròn để dễ đối chiếu khoảng cách $\text{Spread}$).
- **Dải Khung Dự Báo 3–5–7 Ngày (`Thận trọng – Cơ sở – Tích cực`):** Dải quạt mờ (*Confidence Fan*) tô màu `#2B4A21` độ trong suốt `12%–18%`, viền biên mảnh, thể hiện rõ biên độ dao động khách quan.
- **Nhãn Biến động Ngày ($\Delta$ so với hôm qua):**
  - Nhích tăng: Nền xanh nhạt `bg-[#eef5eb]` chữ `text-primary` (`+2.000đ`).
  - Điều chỉnh giảm: Nền hồng nhạt `bg-[#fdf2f4]` chữ `text-accent` (`-3.000đ`).
  - Đi ngang / Ổn định: Nền `bg-cream` chữ `text-dark`.

---

## 3. Typography & Khả năng Đọc Ngoài Trời (Mobile-First Readability)

- **Phông chữ chuẩn:** Google Font **`Roboto`** (`subsets: ["vietnamese"]`, các độ đậm `300, 400, 500, 700, 900`), khai báo biến `--font-roboto` giống hệt `anh2ti-portal/src/app/layout.tsx`.
- **Chữ số Bảng giá (`tabular-nums`):** Bắt buộc áp dụng class `tabular-nums` cho toàn bộ cột giá (`VNĐ/kg`, `NDT/kg`, `mm mưa`, `%`) để các con số thẳng hàng dọc tuyệt đối, dễ quét mắt so sánh giữa **Loại A – Loại B – Hàng Xô**.
- **Kích thước tối ưu cảm ứng:** Mọi nút chuyển vùng, lọc giống, mở xem nguồn dẫn đều đảm bảo chiều cao tối thiểu `min-h-11` / `min-h-12` (`44px–48px`) theo đúng chuẩn đã áp dụng trên `MenuClient.tsx` và `Header.tsx` của `anh2ti-portal`.

---

## 4. Quy chuẩn Các Thành phần Giao diện Dùng chung (UI Components)

### 4.1. Thanh Điều hướng Đầu trang (`Header`)
- Giữ nguyên cấu trúc thương hiệu của `anh2ti-portal`:
  - Cụm Logo bên trái: Ảnh tròn `logo-anh2ti-backgound.webp` (`border-2 border-white shadow-sm bg-cream`) + chữ **`Anh 2 Tí.`** (dấu chấm màu `text-secondary`) kèm nhãn phụ nhỏ gọn `Bản Tin Giá Sầu`.
  - Menu điều hướng trung tâm (`border-b-2 border-secondary` khi đang chọn):
    1. `Tổng quan Giá & Dự báo` (`/`)
    2. `Chuỗi Chi phí TQ – VN` (`/#netback`)
    3. `Thời tiết 18 Huyện` (`/#thoi-tiet`)
    4. `Nguồn dẫn & Phương pháp` (`/phuong-phap`)
  - Nút liên kết hệ sinh thái bên phải: Nút pill tròn màu vàng `bg-secondary hover:bg-secondary-hover text-dark rounded-full font-bold shadow-lg shadow-secondary/30` dẫn về cổng chính **`Về Anh2Ti.com ↗`**.

### 4.2. Khối Banner Đầu trang & Thẻ Nổi (`Hero Market Banner` + `-mt-8 Overlap`)
- Áp dụng đúng mẫu thiết kế trang con của `anh2ti-portal` (như tại `src/app/branches/page.tsx`):
  - Nền `bg-primary text-white pt-28 pb-16 px-6 relative overflow-hidden` với 2 quầng sáng mờ trang trí (`bg-secondary` & `bg-white` `blur-3xl opacity-10`).
  - Hiển thị tiêu đề bản tin ngày (VD: **BẢN TIN GIÁ & DỰ BÁO SẦU RIÊNG — 12/11/2026**), thanh thông số nhanh gồm: **Tỷ giá `CNY/VND`**, **Trạng thái Cửa khẩu**, **Giờ cập nhật bản tin (1 lần/ngày)**.
  - Ngay bên dưới dùng kỹ thuật đẩy khối `-mt-8 relative z-20` để đặt **3 Thẻ Tóm tắt Khu vực (Miền Tây – Miền Đông – Tây Nguyên)** nổi lên trên nền `bg-cream`.

### 4.3. Nút Lọc Dạng Viên Thuốc (`Filter Pills`)
- Đồng bộ 100% với bộ lọc danh mục của `MenuClient.tsx`:
  - **Đang chọn (Active):** `px-4 py-2 rounded-full text-sm font-semibold bg-primary text-white shadow-sm`
  - **Chưa chọn (Inactive):** `px-4 py-2 rounded-full text-sm font-semibold bg-white text-primary border border-primary hover:bg-cream`
- Dùng cho bộ chọn **Khu vực (`Tất cả` | `Miền Tây` | `Miền Đông` | `Tây Nguyên`)** và **Giống (`Monthong (Thái)` | `Ri6`)**.

### 4.4. Thẻ Dữ liệu & Khối Phân tích (`Cards & Glass Panels`)
- **Card tiêu chuẩn:** `bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden` (hoặc nhấn viền đỉnh `border-t-4 border-primary` như ở `WhyUs.tsx` cho các thẻ chỉ số quan trọng).
- **Hiệu ứng kính mờ (`glass-panel` / `glass-dark`):** Tái sử dụng đúng `@utility glass-panel` từ `globals.css` cho các thanh chú thích nổi hoặc hộp chi tiết công thức.

### 4.5. Chân trang (`Footer`)
- Đồng bộ cấu trúc `bg-dark text-white pt-16 pb-10 border-t-4 border-primary` của `anh2ti-portal/src/components/layout/Footer.tsx`:
  - Cột 1–2: Logo `Anh 2 Tí.`, giới thiệu chuyên trang dữ liệu khách quan thuộc hệ sinh thái Anh 2 Tí, cụm nút mạng xã hội (`Facebook`, `TikTok`, `Instagram`).
  - Cột 3: Thông tin liên hệ chuẩn (`Ấp Lợi Hoà, Thanh Mỹ, Đồng Tháp`, Hotline `1900 6688`, `cskh@anh2ti.vn`) & Liên kết nhanh về `anh2ti.com`.
  - Cột 4 & Dòng cuối: **Tuyên bố Trung lập & Minh bạch Nguồn tin** (*"Hệ thống chỉ tổng hợp dữ liệu có trích dẫn nguồn và tính toán khung giá dự báo theo mô hình định lượng khách quan; tuyệt đối không đưa ra khuyến nghị mua hay bán"*).

---

## 5. Bố cục Trang Chủ Chuyên Trang Dự Báo (`Page Wireframe`)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ HEADER CỐ ĐỊNH: [Logo Anh 2 Tí. | Bản Tin Giá Sầu]  [Menu] [Anh2Ti.com↗]│
├──────────────────────────────────────────────────────────────────────────┤
│ BANNER XANH (#2B4A21):                                                   │
│  • Nhãn: Cập nhật 1 lần/ngày • Ngày 12/11/2026                           │
│  • Tiêu đề vàng (#DEAA21): DỰ BÁO & ĐỐI CHIẾU GIÁ SẦU RIÊNG VIỆT - TRUNG │
│  • Thanh chỉ số vĩ mô: [1 CNY = 3.550đ] [Cửa khẩu: Bình thường] [Nguồn] │
├──────────────────────────────────────────────────────────────────────────┤
│ KHỐI THẺ NỔI (-mt-8 trên nền #F2F4DE):                                   │
│  [Bộ lọc Giống: (• Monthong / Thái) (  Ri6 )]                            │
│  ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────┐    │
│  │ MIỀN TÂY           │ │ MIỀN ĐÔNG          │ │ TÂY NGUYÊN         │    │
│  │ Loại A: 92.000đ/kg │ │ Loại A: -- (Hết vụ)│ │ Loại A: 88.000đ/kg │    │
│  │ Loại B: 74.000đ/kg │ │ Loại B: --         │ │ Loại B: 70.000đ/kg │    │
│  │ Hòa vốn TQ: 92.2k  │ │ Cung: Trái vụ      │ │ Cung: Vét vụ cao   │    │
│  │ Dự báo 5N: 90–96k  │ │                    │ │ Dự báo 5N: 85–92k  │    │
│  └────────────────────┘ └────────────────────┘ └────────────────────┘    │
├──────────────────────────────────────────────────────────────────────────┤
│ KHỐI 2: KHUNG DỰ BÁO GIÁ 3 – 5 – 7 NGÀY TỚI (Theo Vùng & Giống đang chọn)│
│  • Biểu đồ Lịch sử + Quạt Dự báo [Thận trọng – Cơ sở – Tích cực]         │
│  • Bảng tóm tắt các lực tác động hôm nay (Chợ TQ, Cửa khẩu, Cung địa     │
│    phương Optional, Thời tiết huyện) — KHÔNG khuyến nghị Mua/Bán         │
├──────────────────────────────────────────────────────────────────────────┤
│ KHỐI 3: CẦU NỐI GIÁ MINH BẠCH TRUNG QUỐC → KHO VIỆT NAM (Netback Bridge) │
│  • Giá Chợ Giang Nam & Gia Hưng hôm nay (NDT/thùng & NDT/kg)             │
│  • Thác chi phí 1 Cont 40RF (Hoa hồng sạp, Hao hụt, VAT 9%, Xe lạnh,     │
│    Đóng gói) -> Giá Hòa Vốn Kho VN (Cho phép bấm xem chi tiết từng vùng) │
├──────────────────────────────────────────────────────────────────────────┤
│ KHỐI 4: LƯỚI THỜI TIẾT & CUNG ỨNG 18 HUYỆN TRỌNG ĐIỂM                    │
│  • Lọc theo vùng -> Thẻ/Bảng 18 huyện (Cai Lậy, Cái Bè, Long Khánh,      │
│    Đạ Huoai, Krông Pắc, Di Linh...): Mưa 3 ngày qua, Dự báo mưa 5 ngày   │
│    tới, Độ ẩm & Trạng thái mùa vụ/sản lượng địa phương (nếu có)          │
├──────────────────────────────────────────────────────────────────────────┤
│ KHỐI 5: THƯ VIỆN NGUỒN DẪN HÔM NAY (Verified Citations: CN • TH • VN)    │
│  • Danh sách bài gốc, trích đoạn tiếng Trung/Việt, nhãn Tier 1-2-3 & URL │
├──────────────────────────────────────────────────────────────────────────┤
│ FOOTER ĐẬM (#1C2915, viền trên #2B4A21): Đồng bộ anh2ti.com + Disclaimer │
└──────────────────────────────────────────────────────────────────────────┘
```

