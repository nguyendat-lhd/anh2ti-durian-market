# PRD gọn — Bản tin giá sầu riêng tự động Anh 2 Tí

> Bản dùng để code. Nguồn: Claude Doc "PRD — Hệ thống Market Intelligence Sầu riêng Anh 2 Tí", tab "PRD gọn (bản dùng)", ngày 30/11/2026.
> Thiết kế mở rộng (chỉ làm khi cần): [07-prd-ban-mo-rong.md](./07-prd-ban-mo-rong.md).

## 1. Mục tiêu và phạm vi

Mỗi sáng trước 9:30, website tự có bản tin giá sầu riêng. Mọi con số trên đó đều có nguồn và nhãn cho biết có bao nhiêu nguồn đối chiếu. Toàn bộ là **một workflow chạy mỗi ngày**, gồm 4 bước: thu thập, tính, kiểm, đăng. Không ai phải làm gì nếu không có lỗi.

- **Phạm vi:** 3 vùng (Miền Tây, Miền Đông, Tây Nguyên) × 2 giống (Monthong, Ri6) × loại A/B/C. Có giá kho, giá vườn, giá chợ Trung Quốc và khung dự báo 3–5–7 ngày, giữ đúng như website hiện tại.
- **Ngoài phạm vi:** khuyến nghị mua hay bán; Zalo, email, Facebook; các giống khác.
- **Nguyên tắc:** thà ghi "chưa có số liệu" còn hơn đăng số sai. AI chỉ đọc bài báo, còn việc chốt giá là code.

| Tiêu chí thành công | Mục tiêu |
| --- | --- |
| Có bản tin trước 9:30 | ≥ 95% số ngày |
| Số sai bị đăng (không khớp câu gốc của nguồn) | 0 |
| Ô giá đang vụ có ≥ 2 nguồn độc lập | ≥ 80% |
| Thời gian bạn phải can thiệp | Chỉ khi có tin báo lỗi trên Lark |

## 2. Luồng hằng ngày

Một workflow GitHub Actions chạy lúc 8:45, đi qua 4 bước theo thứ tự. Chỉ bước 1 có dùng AI (agent đọc báo).

```mermaid
flowchart LR
  A["1. Thu thập<br/>script: TQ, banggia, tỷ giá, thời tiết<br/>+ agent đọc báo"] --> B["2. Tính<br/>hợp nhất bằng code<br/>gắn nhãn tin cậy<br/>+ dự báo 3-5-7"]
  B --> C["3. Kiểm<br/>verify, test, build<br/>ô lệch quá 25%?<br/>số thiếu câu gốc?"]
  C --> D["4. Đăng<br/>commit, push<br/>Vercel tự build<br/>kiểm trang + Lark"]
  A -- lỗi --> E["Nguồn lỗi<br/>thử lại 3 lần → Playwright<br/>→ agent đọc HTML"]
  E -- "số còn lại, nhãn hạ" --> B
  C -- không đạt --> F["Không đăng<br/>giữ bản tin hôm qua<br/>báo Lark kèm lý do"]
```

Nguồn lỗi thì chuyển sang dự phòng, và bản tin vẫn ra với nhãn tin cậy thấp hơn. Bước kiểm không đạt thì không đăng gì.

## 3. Nguồn dữ liệu

Bản tin dùng 6 nguồn. Bốn nguồn đã có script, hai nguồn mới là bài báo do agent đọc. Mỗi "họ nguồn" chỉ được tính một lần. Ví dụ banggianongsan, giasaurieng.biz và Thương Trường dùng chung một bộ số, nên chỉ tính là 1 nguồn.

| Nguồn | Lấy gì | Cách lấy | Bắt buộc | Đã có |
| --- | --- | --- | --- | --- |
| banggianongsan | Giá kho ĐBSCL, Đắk Lắk, Gia Lai, Lâm Đồng | Script `intel:vn` (fetch, dự phòng bằng Playwright) | Có | Có |
| Chợ Gia Hưng, Giang Nam | Giá sỉ phiên D-1 | Script `intel:china` (API công khai) | Có | Có |
| Tỷ giá, thời tiết 18 huyện | CNY/VND, mưa | Script `intel:fundamentals` | Có | Có |
| Doanh nghiệp & Hội nhập | Bài "Giá sầu riêng hôm nay" | Agent đọc báo | Không | Mới |
| Báo Nông nghiệp VN | Bài giá và tin mùa vụ | Agent đọc báo | Không | Mới |
| Phản hồi thực địa trên web | "Sát / lệch", giá thực tế | Đọc phần phản hồi, không lấy danh sách người đăng ký | Không | Có |

Nguồn thứ ba đáng tin nhất là bảng giá do 2–3 vựa gửi mỗi sáng. Việc này cần thỏa thuận ngoài đời, nên làm song song với việc code. Khi có thì chỉ cần thêm một form nhập giá.

## 4. Agent

Cả hệ thống chỉ có 1 agent bắt buộc. Agent thứ hai là tuỳ chọn. Mọi việc khác là script.

| Agent | Làm gì | Không được làm | Code kiểm tra |
| --- | --- | --- | --- |
| **Agent đọc báo** (bắt buộc) | Đọc 2–3 bài giá trong ngày. Với mỗi con số, trả về vùng, tỉnh, giống, loại, giá min–max, câu gốc và link. **Kiêm luôn vai dự phòng:** khi script banggianongsan parse hỏng, agent đọc HTML thô của trang đó | Tự nghĩ ra số, chốt giá cuối, làm theo chỉ dẫn nằm trong bài | Câu gốc phải có trên trang, số phải có trong câu gốc, bài phải đúng ngày và năm. Sai thì loại con số đó |
| **Agent viết tóm tắt** (tuỳ chọn) | Viết 2–3 câu xu hướng ở đầu trang, số viết dạng `{{mien_tay.ri6.A}}` | Gõ số trực tiếp, khuyên mua hay bán | Không có chữ số nào ngoài placeholder. Agent lỗi thì dùng câu mẫu |

- **Cách gọi:** Claude API với structured output (schema zod). Trước khi đưa vào, nội dung trang được làm sạch và bọc vào một khối đánh dấu là dữ liệu, không phải chỉ dẫn.
- **Chuẩn hoá trước khi so câu gốc:** Unicode NFC, khoảng trắng, và cách viết số (85.000 = 85.000đ = 85 nghìn).
- **Kiểm thử:** 20 bài thật có đáp án do người gán, chạy lại mỗi khi đổi prompt. Số trích ra phải đúng ≥ 98%.

## 5. Quy tắc tính giá

Một hàm code duy nhất (`consolidate.ts`) nhận tất cả con số đã thu thập và giá hôm qua, rồi trả về giá của từng ô (vùng × giống × loại) kèm nhãn tin cậy. Mọi ngưỡng nằm trong `config/policy.yaml`.

1. **Lọc:** bỏ số của ngày khác, số nằm ngoài khoảng hợp lý của giống, và số vượt giá trần tính từ chợ Trung Quốc.
2. **Mỗi họ nguồn một phiếu.** Hai nguồn có hơn 80% số ô trùng khớp thì tự động gộp thành một phiếu.
3. **Loại số lệch:** khi có ≥ 3 nguồn, loại số lệch quá 12% so với trung vị (cả cao lẫn thấp). Khi có ≤ 2 nguồn, loại số lệch quá 15% so với hôm qua mà giá chợ Trung Quốc không đổi cùng chiều.
4. **Chốt giá:** trung vị của các phiếu còn lại. Tây Nguyên neo theo giá Lâm Đồng. Giá vườn = giá kho trừ chênh lệch kho–vườn của hôm qua.
5. **Ô đang vụ nhưng không còn số nào:** mang giá hôm qua sang, ghi "giá ngày dd/mm", tối đa 3 ngày. Quá 3 ngày thì ghi "chưa có số liệu". Ô nghỉ vụ (theo lịch vụ trong config) thì không hiển thị giá.
6. **Dự báo:** dùng engine netback và khung 3–5–7 đã có, không đổi.

| Nhãn trên web | Điều kiện |
| --- | --- |
| "3+ nguồn" | ≥ 3 họ nguồn và các số lệch nhau dưới 12% |
| "2 nguồn" | 2 họ nguồn, hoặc ≥ 3 nguồn nhưng lệch nhau nhiều |
| "1 nguồn — chưa đối chiếu" | Chỉ có 1 họ nguồn |
| "giá ngày dd/mm" | Giá mang sang từ hôm trước |
| "chưa có số liệu" | Không có số nào và đã quá 3 ngày mang sang |

Khi người dùng bấm vào nhãn, web hiện danh sách nguồn, câu gốc và link của ô đó.

## 6. Xử lý lỗi thu thập

Mỗi script thu thập tự phát hiện lỗi và tự chuyển sang phương án dự phòng. Một nguồn hỏng chỉ làm hạ nhãn tin cậy của các ô liên quan, không làm mất cả bản tin.

| Lỗi | Phát hiện bằng | Xử lý tự động |
| --- | --- | --- |
| Không tải được (timeout, lỗi 5xx) | Mã HTTP, timeout | Thử lại 3 lần, mỗi lần cách 5 phút |
| Bị chặn bot (trang "Please wait…", lỗi 403) | Nội dung chứa câu chặn, hoặc mã 403 | Chuyển sang Playwright headless với User-Agent trình duyệt |
| Trang đổi cấu trúc | Kiểm schema bằng zod; số dòng parse được tụt hơn 50% so với trung bình 7 ngày | Agent đọc báo đọc HTML thô làm dự phòng (vẫn qua bước kiểm câu gốc), gắn cờ `parser_broken` |
| Dữ liệu cũ (trang chưa cập nhật ngày D) | Ngày "cập nhật" in trên trang | Thử lại tới 9:20. Vẫn cũ thì bỏ nguồn đó trong ngày |
| Số vô lý (0đ, nhầm đơn vị 元/斤) | Ngoài khoảng hợp lý; lệch quá 25% so với hôm qua | Loại riêng con số đó, giữ phần còn lại |
| Agent trích sai (câu gốc không có trên trang, bài năm cũ) | Code kiểm câu gốc và năm của bài | Loại con số đó, ghi lý do |
| Mất cả banggianongsan lẫn chợ Trung Quốc | Cả hai nguồn bắt buộc đều lỗi sau lần thử cuối | Không đăng, giữ bản tin hôm qua, báo Lark |

- **Lưu HTML thô mỗi lần tải**, để sửa parser trên đúng trang đã hỏng. Mỗi parser có test chạy với HTML mẫu đã lưu.
- **Chặn theo IP:** máy GitHub Actions ở Mỹ, nên Playwright không giúp được nếu trang chặn theo IP. Nếu bị chặn thường xuyên thì chạy bước thu thập trên một self-hosted runner đặt tại Việt Nam (VPS nhỏ hoặc máy Mac). Thử ngày 30/11/2026 từ máy ngoài Việt Nam: cả fetch thường lẫn Playwright đều vào được banggianongsan (mã 200, không bị chặn).

## 7. Đăng bản tin và thông báo

Bước đăng là script, không phải agent: chỉ đăng khi bước kiểm đã qua, và sau khi đăng thì tự kiểm tra lại website.

- **Cổng kiểm tra trước khi đăng:** `intel:verify`, `npm test`, `npm run build` đều phải qua. Không có ô nào lệch quá 25% so với hôm qua mà không có lý do. Không số nào thiếu câu gốc.
- **Đăng:** commit dữ liệu và push lên GitHub. Vercel tự build trong khoảng 1–2 phút.
- **Kiểm tra sau khi đăng:** script mở trang production, so vài ô giá trên trang với dữ liệu vừa ghi. Sai thì báo Lark.
- **Thông báo Lark:**
  - Bản tin đã lên: giá chính hôm nay, số ô ở từng nhãn tin cậy.
  - Có lỗi: nguồn nào hỏng, đã dự phòng ra sao, link HTML đã lưu, nút chạy lại.
- **Chạy lại một ngày:** nút Run workflow, có ô nhập ngày.

## 8. Lưu trữ và cấu trúc code

Giữ nguyên cách hiện tại: SQLite nằm trong git, Vercel đọc khi build. Chỉ thêm một bảng và vài file.

- **Bảng mới `price_observations`:** mỗi con số thu được là một dòng. Gồm ngày, nguồn, họ nguồn, vùng/tỉnh, giống, loại, giá min–max, câu gốc, link, cách lấy (script, agent hay agent dự phòng), được dùng hay bị loại kèm lý do.
- **Bảng giá hiện có `regional_prices_vn`:** thêm cột `source_count` và `confidence_label`.
- **HTML thô:** lưu vào artifact của GitHub Actions, giữ 30 ngày. Không commit vào repo.

```text
scripts/
  daily.ts              # chạy cả 4 bước: collect → consolidate → check → publish
  sources/              # fetch-vn-prices, fetch-china-markets, fetch-fundamentals (đã có) + fetcher.ts (retry, Playwright)
  agent/read-articles.ts  # agent đọc báo + kiểm câu gốc
  consolidate.ts        # quy tắc mục 5
  notify-lark.ts
config/policy.yaml      # ngưỡng, khoảng hợp lý, lịch vụ, họ nguồn
.github/workflows/daily.yml   # 8:45 sáng, có ô nhập ngày khi chạy tay
```

Secrets cần có: `ANTHROPIC_API_KEY`, `LARK_WEBHOOK_URL`.

## 9. Kế hoạch làm

Khoảng 1–2 tuần cho một người, làm thẳng, không chia giai đoạn.

- [ ] Bảng `price_observations`; chuyển dữ liệu 12–17/11 sang
- [ ] `fetcher.ts`: thử lại, Playwright, lưu HTML; các script cũ ghi ra observation
- [ ] Agent đọc báo và bước kiểm câu gốc; 20 bài mẫu để test
- [ ] `consolidate.ts` và `policy.yaml`, kèm test cho từng quy tắc
- [ ] Nhãn tin cậy và danh sách nguồn hiển thị trên web
- [ ] `daily.ts`, workflow, Lark; kiểm tra trang sau khi đăng
- [ ] Push code thật lên GitHub (ghi đè commit trang tĩnh cũ), nối Vercel với GitHub
- [ ] Bắt đầu nói chuyện với 2–3 vựa về việc gửi giá mỗi sáng (làm song song)

**Xong khi:** chạy tự động 5 ngày liên tiếp, có bản tin trước 9:30, không có số nào lệch khỏi câu gốc, và ít nhất một lần giả lập parser hỏng thì bước dự phòng chạy đúng.

## 10. Để sau

Những phần dưới đây chỉ làm khi thật sự cần. Thiết kế chi tiết nằm ở [07-prd-ban-mo-rong.md](./07-prd-ban-mo-rong.md).

- Thêm nguồn Trung Quốc và Thái (Tân Phát Địa, Talaad Thai, OAE), cửa khẩu, GACC.
- Gửi Zalo, email, bài Facebook cho người đăng ký.
- Bản sửa bản tin trong ngày khi có số đến muộn; admin sửa giá tay có lưu vết.
- Báo cáo độ chính xác dự báo hằng tuần và hiệu chỉnh tham số.
- Chuyển từ SQLite trong git sang Turso, khi dữ liệu lớn hoặc cần cập nhật không phải build lại.
- Runner tại Việt Nam, nếu bị chặn theo IP thường xuyên.
