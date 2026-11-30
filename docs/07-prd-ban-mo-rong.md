# PRD — Hệ thống Market Intelligence Sầu riêng Anh 2 Tí (DDD · Hub & Spoke)

> Bản mở rộng, chỉ dùng tham khảo khi cần mở rộng. Bản dùng để code: [06-prd.md](./06-prd.md). Nguồn: Claude Doc, tab "Bản mở rộng (tham khảo sau)", 30/11/2026.

Nov 30, 2026 · @Nguyen Dat

## 1. Tổng quan và mục tiêu

Viết lại hệ thống theo kiến trúc hub & spoke và DDD. Mục tiêu: mỗi sáng, trước 9:30, có bản tin giá sầu riêng được hợp nhất từ ít nhất 3 họ nguồn độc lập, chạy tự động hoàn toàn, và mọi con số đều truy ngược được tới trích đoạn gốc.

**Hiện trạng:** app Next.js đọc từ SQLite nằm trong git. Bản tin do skill `durian-market-intel` chạy tay trên máy local, và dữ liệu đang dừng ở ngày 17/11/2026. Toàn bộ việc thu thập, đánh giá và chốt giá nằm trong một phiên LLM. Các luật nghiệp vụ (≥3 nguồn, loại ngoại lai, chuỗi giá liên tục) chỉ được viết thành văn bản, chưa có code nào bắt buộc. Giá VN thực tế chỉ có khoảng 2 nguồn độc lập, vì banggianongsan, giasaurieng.biz và Thương Trường dùng chung một bộ dữ liệu.

**Nguyên tắc thiết kế:** LLM chỉ đứng ở rìa, làm hai việc là trích xuất số từ văn bản và kiểm duyệt hoặc biên tập. Mọi quyết định nghiệp vụ nằm trong code của hub, được version hoá và có test.

| Chỉ số thành công | Mục tiêu (đề xuất) | Cách đo |
| --- | --- | --- |
| Ngày có bản tin trước 9:30 | ≥ 95% số ngày trong tháng | `job_runs`, giờ phát hành của `daily_bulletins` |
| Ô giá đang vụ đủ họ nguồn | ≥ 80% số ô có ≥ 2 họ và ≥ 50% có ≥ 3 họ; nâng lên 80% có ≥ 3 họ khi đã có giá vựa | `consolidated_prices.family_count` |
| Truy vết | 100% con số công bố trỏ tới ≥ 1 observation có URL và trích đoạn gốc | Ràng buộc khoá ngoại + kiểm tra khi phát hành |
| Số liệu sai bị đăng | 0 số không khớp với trích đoạn gốc | Reviewer + kiểm tra trích dẫn bằng code |
| Độ chính xác dự báo +3 ngày | MAPE giá kho bình quân ≤ 5% (cần chốt baseline) | `forecast_evaluations` hằng tuần |
| Công sức người vận hành | ≤ 10 phút/tuần khi không có ngoại lệ | Số lần duyệt tay trong `daily_bulletins` |

## 2. Phạm vi

Bản viết lại giữ nguyên phạm vi nghiệp vụ hiện tại: 3 vùng × 2 giống, với giá kho, giá vườn và dự báo 3–5–7 ngày. Phần thay đổi là cách thu thập, kiểm chứng và phát hành.

**Trong phạm vi**

- Giá thu mua Việt Nam ở 3 vùng (Miền Tây, Miền Đông, Tây Nguyên), 2 giống (Monthong, Ri6), các loại A / B / C\_kem. Có cả giá kho và giá vườn.
- Tín hiệu dẫn dắt: chợ đầu mối Trung Quốc (Gia Hưng, Giang Nam, Tân Phát Địa), giá và tiến độ vụ của Thái Lan, cửa khẩu và GACC, tỷ giá CNY/VND, thời tiết 18 huyện.
- Định giá netback và khung dự báo +3/+5/+7 ngày, kèm đánh giá sai số dự báo hằng tuần.
- Bản tin ngày có phiên bản (cho phép phát hành bản sửa trong ngày), trang lịch sử, trang quản trị.
- Phân phối: website, cảnh báo Lark/Telegram, bản nháp bài Facebook, gửi tin Zalo/email cho người đăng ký.
- Thu phản hồi thực địa từ cộng đồng và dùng làm tín hiệu kiểm chứng.

**Ngoài phạm vi**

- Khuyến nghị mua, bán, neo vườn hay bàn chuyện lời lỗ. Đây là guardrail bắt buộc, kế thừa từ SKILL.md.
- Musang King, Black Thorn và các giống khác. Để giai đoạn sau, vì schema đã chừa sẵn chỗ.
- Sàn giao dịch, khớp lệnh, thanh toán, app mobile native.
- Giá bán lẻ và giá xuất khẩu FOB.

## 3. Người dùng và use case

Người đọc cần mặt bằng giá hôm nay và biết con số đó đáng tin tới đâu. Người vận hành chỉ cần can thiệp khi hệ thống báo có ngoại lệ.

| Người dùng | Cần gì | Kênh |
| --- | --- | --- |
| Nhà vườn | Giá vườn hôm nay ở vùng mình, xu hướng 3–7 ngày | Web (mobile), Zalo |
| Thương lái, vựa, kho | Giá kho các vùng, chợ Trung Quốc, tình hình cửa khẩu | Web, Zalo/email |
| Quán Anh 2 Tí (nhập nguyên liệu) | Thời điểm giá thấp để gom hàng cho quán | Web, Lark |
| Biên tập viên / admin | Duyệt ngoại lệ, sửa nguồn, xem sức khoẻ hệ thống | `/quan-tri`, Lark |
| Người đăng ký nhận tin | Bản tin sáng ngắn gọn | Zalo OA, email |

1. **UC1. Xem bản tin hôm nay:** bảng giá theo vùng × giống × loại, kèm nhãn độ tin cậy và nút "xem nguồn" cho từng ô.
2. **UC2. Truy vết một con số:** từ ô giá xem được danh sách observation, mỗi observation có nguồn, giờ đăng, trích đoạn gốc và link.
3. **UC3. Xem lịch sử và độ chính xác dự báo:** so khung dự báo cũ với giá thực tế, kèm MAPE theo tuần.
4. **UC4. Gửi phản hồi thực địa:** đánh giá bản tin (sát / lệch nhẹ / chưa sát), báo giá thực tế cao hay thấp hơn, kèm ghi chú.
5. **UC5. Duyệt ngoại lệ:** khi điểm tin cậy thấp hoặc reviewer gắn cờ, admin nhận Lark, xem chênh lệch, rồi chọn duyệt, giữ lại hoặc sửa.
6. **UC6. Quản lý nguồn:** thêm hoặc tắt nguồn, gán họ nguồn và tier, xem nguồn nào đã hỏng bao nhiêu ngày.
7. **UC7. Nhập giá vựa thủ công:** vựa đối tác hoặc admin nhập bảng giá sáng qua form. Dữ liệu đi vào hệ thống như một spoke tier 3.
8. **UC8. Nhận bản tin:** người đăng ký nhận tin Zalo/email sau khi bản tin được phát hành.

## 4. Ngôn ngữ nghiệp vụ thống nhất

Mỗi thuật ngữ dưới đây dùng đúng một tên ở mọi nơi: trong code, database, prompt và giao diện. Cột "Tên trong code" là tên bắt buộc.

| Thuật ngữ | Tên trong code | Định nghĩa |
| --- | --- | --- |
| Nguồn | `Source` | Một trang, API, bài báo hoặc form cung cấp dữ liệu. Có tier 1/2/3 và thuộc đúng một họ nguồn |
| Họ nguồn | `SourceFamily` | Nhóm các nguồn dùng chung dòng dữ liệu gốc. Mỗi họ chỉ được một phiếu khi hợp nhất. Ví dụ: banggianongsan, giasaurieng.biz và Thương Trường cùng một họ |
| Bản chụp thô | `RawCapture` | Nội dung tải về từ một nguồn tại một thời điểm, có hash. Bất biến |
| Quan sát giá | `PriceObservation` | Một con số giá do một nguồn công bố cho một phạm vi (vùng/tỉnh/chợ), giống, loại và cơ sở giá, kèm trích đoạn gốc. Bất biến |
| Tín hiệu thị trường | `MarketSignal` | Quan sát không phải giá: thời tiết, tỷ giá, xe tồn ở cửa khẩu, tiến độ vụ, thông báo GACC |
| Cơ sở giá | `PriceBasis` | `warehouse` (giá kho), `farmgate` (giá vườn), `cn_wholesale` (giá sỉ chợ Trung Quốc), `th_wholesale` (giá sỉ Thái) |
| Giá kho | `warehouse` | Giá kho đóng gói thu mua, thường là cắt lựa theo loại |
| Giá vườn | `farmgate` | Giá thương lái trả tại vườn. Thấp hơn giá kho một khoảng chênh |
| Chênh kho–vườn | `Spread` | Giá kho trừ giá vườn, tính theo từng dòng min/avg/max và mang sang từ ngày trước |
| Giá hợp nhất | `ConsolidatedPrice` | Giá đại diện của một ô (ngày × vùng × giống × loại × cơ sở giá), do chính sách hợp nhất tính ra |
| Điểm tin cậy | `Confidence` | Điểm từ 0 đến 1 và mức `high` / `medium` / `low` / `insufficient` của một giá hợp nhất |
| Ô đang vụ | `isInSeason` | Vùng × giống đang có hàng giao dịch. Ô nghỉ vụ thì không gán giá |
| Vùng neo | `AnchorProvince` | Tỉnh đại diện giá cho một vùng, ví dụ Tây Nguyên neo theo Lâm Đồng |
| Phiên chợ | `MarketSession` | Một phiên giao dịch của chợ Trung Quốc. Bản tin ngày D dùng phiên D-1 |
| Giá hoà vốn netback | `NetbackFairValue` | Giá trần hợp lý tại Việt Nam, suy ngược từ giá chợ Trung Quốc trừ chi phí và hao hụt |
| Khung dự báo | `ForecastBand` | Dải low/mid/high cho +3, +5, +7 ngày |
| Bản tin ngày | `DailyBulletin` | Gói công bố của ngày D, có các phiên bản (revision) và trạng thái |
| Trích dẫn | `Citation` | Nguồn công khai tier 1/2 có URL, sinh ra từ observation đã dùng. Không nhập tay |
| Ngày bản tin | `reportDate` (D) | Ngày theo giờ Việt Nam mà bản tin mô tả |
| Ô | Cell | Đơn vị giá nhỏ nhất của bản tin: ngày × vùng × giống × loại × cơ sở giá. Mọi chỉ số và mức tin cậy đều tính theo ô |
| Lần hợp nhất chuẩn | isCurrent | Lần hợp nhất mà revision đã phát hành mới nhất tham chiếu tới. Lịch sử, giá D-1 và đánh giá dự báo chỉ đọc lần này |
| Hiệu chỉnh tay | ManualCorrection | Giá do admin ghi đè cho một ô, bắt buộc có lý do và lưu vết. Không sửa observation |
| Lịch vụ | SeasonCalendar | Cấu hình tháng vào vụ của từng vùng × giống, là cơ sở để xác định isInSeason |
| Tự công bố khi quá hạn | auto\_released | Trạng thái của bản tin bị giữ nhưng quá hạn duyệt, được công bố kèm nhãn tin cậy từng ô |

## 5. Bounded contexts

Hệ thống chia thành 7 context. Core domain là **Hợp nhất giá** và **Định giá & dự báo**: đây là nơi tạo ra giá trị khác biệt, nên phải là code thuần và có test, không dùng LLM.

| Context | Loại | Trách nhiệm | Sở hữu |
| --- | --- | --- | --- |
| Thu thập nguồn (Source Acquisition) | Generic | Spokes vào. Tải nội dung, parse hoặc trích xuất thành observation. Mỗi adapter là một lớp chống hỏng (anti-corruption layer) riêng | `RawCapture`, adapter, extractor |
| Quan sát thị trường (Market Observation) | Supporting | Kho trung tâm của hub: danh mục nguồn và họ nguồn, sức khoẻ nguồn, observation và tín hiệu | `Source`, `SourceFamily`, `PriceObservation`, `MarketSignal` |
| Hợp nhất giá (Price Consolidation) | **Core** | Chính sách lọc, loại ngoại lai, đếm họ nguồn, chuỗi liên tục, giá vườn và điểm tin cậy | `ConsolidatedPrice`, `ConsolidationRun` |
| Định giá & dự báo (Valuation & Forecast) | **Core** | Netback, khung dự báo 3–5–7, đánh giá sai số và hiệu chỉnh | `Forecast`, `ForecastEvaluation` |
| Biên tập & phát hành (Bulletin) | Supporting | Gói dữ liệu thành bản tin, chạy cổng chất lượng, duyệt, quản lý phiên bản | `DailyBulletin`, `BulletinRevision` |
| Phân phối (Distribution) | Generic | Spokes ra: web, Lark/Telegram, Facebook, Zalo, email | `Delivery` |
| Cộng đồng (Community) | Supporting | Phản hồi thực địa (không chứa dữ liệu cá nhân) và người đăng ký (có dữ liệu cá nhân, tách kho riêng) | `Feedback`, `Subscriber` |

**Quan hệ giữa các context (context map)**

- **Thu thập → Quan sát:** mọi adapter phải nói chung một "ngôn ngữ công bố" (published language) là schema `ObservationDraft`. Chi tiết riêng của từng trang (đơn vị 元/斤, tên cột, HTML) không được lọt qua adapter.
- **Quan sát → Hợp nhất:** quan hệ nhà cung cấp và khách hàng (customer/supplier). Hợp nhất chỉ đọc observation, không bao giờ sửa.
- **Hợp nhất → Định giá:** Định giá dùng giá hợp nhất cùng tín hiệu từ chợ Trung Quốc, tỷ giá và thời tiết.
- **Hợp nhất và Định giá → Biên tập:** Biên tập chỉ tham chiếu tới id, không chép lại số.
- **Biên tập → Phân phối:** giao tiếp qua domain event `BulletinPublished`. Phân phối không gọi ngược vào domain.
- **Cộng đồng → Hợp nhất:** phản hồi đi vào như `MarketSignal` loại `field_feedback` (tier 3). Danh sách người đăng ký chỉ được Phân phối đọc qua một cổng hẹp.

## 6. Kiến trúc hub & spoke

Dữ liệu chỉ chảy một chiều: các spoke vào tạo observation, hub chốt giá và dự báo bằng code, bản tin được duyệt qua cổng chất lượng, rồi các spoke ra phân phối. LLM chỉ xuất hiện ở ngoài rìa (sơ đồ vẽ 3 điểm chính; đủ 9 agent ở mục 11), và đầu ra của nó luôn bị code kiểm tra.

> _Sơ đồ (xem trong Claude Doc): Kiến trúc hub & spoke · 7 context; danh sách đủ 9 agent và worker ở mục 11_

Đọc từ trên xuống: mỗi lớp chỉ biết lớp ngay trên nó qua một hợp đồng (schema hoặc domain event). Thay một nguồn hay một kênh không đụng tới hub.

## 7. Domain model

Observation là bằng chứng: đã ghi thì không bao giờ sửa. Mọi con số công bố đều phải suy ra được từ observation qua một chính sách có version.

### 7.1 Aggregate và bất biến

**Source** (aggregate root, context Quan sát)

- Thuộc tính: `id`, `name`, `url`, `country` (VN/CN/TH/GLOBAL), `tier` (1/2/3), `familyId`, `kind` (`api` / `html` / `article` / `manual_form`), `parserVersion`, `schedule`, `health` (`ok` / `degraded` / `down`), `consecutiveFailures`.
- Bất biến: mỗi nguồn thuộc đúng một họ. Nguồn loại `article` chỉ được trích xuất bằng extractor có kiểm tra trích đoạn. Đổi họ nguồn hoặc tier phải ghi lịch sử.

**RawCapture** (entity, bất biến)

- `id`, `sourceId`, `url`, `fetchedAt`, `httpStatus`, `contentHash` (sha256), `blobRef`, `textExtract`.
- Bất biến: cùng `contentHash` thì không tạo capture mới. Nhờ vậy chạy lại nhiều lần vẫn cho cùng kết quả (idempotent).

**PriceObservation** (aggregate root, bất biến)

- `id`, `captureId`, `sourceId`, `familyId`, `reportDate`, `publishedAt`, `scope` (`{country, region?, province?, market?}`), `variety`, `grade`, `basis`, `unitOriginal` (ví dụ `CNY/jin`), `currency`, `priceMin/Avg/Max` (đã chuẩn hoá về đ/kg hoặc NDT/kg), `rawSnippet`, `extractionMethod` (`parser` / `llm` / `manual`), `extractorVersion`, `extractionConfidence`.
- Bất biến:
  - `min ≤ avg ≤ max`, giá > 0, đơn vị đã chuẩn hoá (元/斤 nhân 2, 元/箱 chia cho trọng lượng tịnh).
  - `rawSnippet` phải là chuỗi con của `RawCapture.textExtract`, và các con số của observation phải xuất hiện trong trích đoạn đó. Code kiểm tra điều này, không phải LLM, nên chặn được số bịa.
  - `publishedAt` nằm ngoài cửa sổ tươi (freshness window) của nguồn thì observation vẫn được ghi, nhưng gắn cờ `stale` và không được bỏ phiếu.

**MarketSignal** (aggregate root, bất biến)

- `kind`: `weather_district`, `fx_rate`, `border_congestion`, `gacc_notice`, `harvest_progress`, `supply_outlook`, `field_feedback`. Mỗi loại có `payload` riêng (được kiểm tra bằng zod), cùng quy tắc truy vết như observation.

**ConsolidatedPrice** (aggregate root, context Hợp nhất)

- Khoá: `(reportDate, region, variety, grade, basis)`.
- Thuộc tính: `priceMin/Avg/Max`, `changeVsPrev`, `observationIds[]`, `rejected[]` (kèm lý do), `familyCount`, `confidenceScore`, `confidenceLevel`, `carriedForwardDays`, `policyVersion`, `runId`.
- Bất biến:
  - Giá vườn ≤ giá kho ở từng dòng.
  - Ô nghỉ vụ thì không có giá.
  - `carriedForwardDays` tối đa 3, quá thì chuyển sang `insufficient`.
  - Chạy lại cùng dữ liệu và cùng `policyVersion` phải cho cùng kết quả.

* Bổ sung:
  - `isCurrent`: mỗi ngày có đúng một lần hợp nhất chuẩn, là lần mà revision đã phát hành mới nhất tham chiếu tới.
  - Ô mang giá sang luôn ở mức `low`, kèm `asOfDate` là ngày có số thật gần nhất.
  - Ô có hiệu chỉnh tay mang `correctionId`.

**Forecast** và **ForecastEvaluation** (context Định giá)

- `Forecast`: `reportDate`, `region`, `variety`, `netbackFairValue`, `bands[{horizon: 3|5|7, low, mid, high}]`, `modelVersion`, `inputsSnapshot`.
- `ForecastEvaluation`: sinh ra khi có giá hợp nhất của ngày D+h. Gồm `actualAvg`, `absPctError`, `inBand`.

**DailyBulletin** (aggregate root, context Biên tập)

- `reportDate`, `revision`, `status` theo vòng đời `draft → in_review → approved → published`. Nhánh khác: `withheld` (giữ lại), auto\_released (tự công bố khi quá hạn duyệt) hoặc `superseded` (đã có bản sửa thay thế).
- Nội dung: `priceRefs[]`, `forecastRefs[]`, `signalRefs[]`, `summaryTemplate` + `summaryRendered`, `citations[]` (sinh tự động), `qualityReport`, `approvals[]`.
- Bất biến:
  - Chỉ phát hành khi mọi cổng chất lượng đã qua, hoặc có admin duyệt.
  - Con số trong tóm tắt chỉ được lấy từ placeholder của dữ liệu.
  - Trích dẫn chỉ gồm nguồn tier 1/2 có URL.
  - Không có câu khuyến nghị mua hay bán.
  - Mỗi ngày có đúng một revision ở trạng thái `published`.

**Feedback** và **Subscriber** (context Cộng đồng)

- `Feedback`: `reportDate`, `region`, `rating`, `direction` (`higher` / `lower` / `accurate`), `fieldPriceNote`. Không chứa thông tin liên lạc.
- `Subscriber`: `channel`, `contact` (mã hoá), `regions[]`, `consentAt`. Nằm ở kho riêng.

**ManualCorrection** (aggregate root, context Hợp nhất)

- `id`, `reportDate`, khoá ô, `priceMin/Avg/Max`, `reason`, `evidenceUrl?`, `createdBy`, `createdAt`, `expiresAt` (mặc định là hết ngày D).
- Bất biến:
  - Bắt buộc có `reason`.
  - Không xoá. Muốn thu hồi thì tạo một correction mới.
  - Ô dùng correction hiển thị nhãn "đã hiệu chỉnh".
  - Observation của ô vẫn được giữ để đối chiếu.
  - Mỗi correction phát event `ManualCorrectionApplied`.

**SeasonCalendar** và **SeasonOverride** (context Hợp nhất)

- `config/season_calendar.yaml` khai báo các khoảng tháng vào vụ của từng vùng × giống, dựa theo `docs/01`.
- Một ô được coi là `isInSeason` khi nằm trong lịch vụ, **hoặc** có từ 2 họ nguồn trở lên báo giá trong ngày D. Trường hợp sau thì tự bật và gắn cờ `season_auto_on`.
- Admin có thể ghi đè bằng `SeasonOverride` (vùng, giống, từ ngày, đến ngày, lý do). Mọi thay đổi phát event `SeasonStatusChanged`.

### 7.2 Domain events

| Event | Phát từ | Ai lắng nghe |
| --- | --- | --- |
| `CaptureFetched` | Thu thập | Extractor, Parser |
| `ObservationRecorded` / `ObservationRejected` | Thu thập → Quan sát | Theo dõi sức khoẻ nguồn |
| `SourceDegraded` / `SourceDown` | Quan sát | Cảnh báo admin |
| `PricesConsolidated` | Hợp nhất | Định giá, Biên tập |
| `ForecastComputed` | Định giá | Biên tập |
| `BulletinDrafted` / `BulletinFlagged` | Biên tập | Reviewer, admin |
| `BulletinPublished` | Biên tập | Phân phối (web, Lark, Zalo, email, Facebook) |
| `BulletinWithheld` | Biên tập | Cảnh báo admin |
| `FeedbackReceived` | Cộng đồng | Hợp nhất (là `MarketSignal`) |
| `ForecastEvaluated` | Định giá | Báo cáo hiệu chỉnh hằng tuần |
| ManualCorrectionApplied | Hợp nhất | Hợp nhất chạy lại, Biên tập ra revision mới, nhật ký audit |
| SeasonStatusChanged | Hợp nhất | Biên tập, cảnh báo admin |
| FamilyDuplicateDetected | Hợp nhất | Cảnh báo admin (xem lại sources.yaml) |

Giai đoạn 1 lưu event trong bảng `domain_events` (outbox pattern), và các job đọc tuần tự. Chưa cần message broker.

## 8. Spokes vào: nguồn và hợp đồng adapter

Mỗi nguồn là một adapter độc lập: tải nội dung về, lưu bản thô, rồi trả ra các `ObservationDraft`. Adapter không chứa bất kỳ logic nghiệp vụ nào. Muốn thêm nguồn thì chỉ cần thêm một thư mục adapter và một dòng cấu hình.

### 8.1 Hợp đồng adapter

```ts
interface SourceAdapter {
  sourceId: string;              // khớp với config/sources.yaml
  fetch(ctx: { reportDate: string }): Promise<RawCaptureInput[]>;
  parse(capture: RawCapture): Promise<ObservationDraft[] | SignalDraft[]>; // parser xác định hoặc LLM extractor
}
```

- **Idempotent:** chạy lại trong cùng ngày không sinh bản ghi trùng. Khoá chống trùng là `contentHash` và bộ `(sourceId, reportDate, scope, variety, grade, basis)`.
- **Lưu bản thô trước, parse sau:** khi sửa parser có thể parse lại từ bản thô mà không phải tải lại.
- **Chuẩn hoá trong adapter:** đơn vị, tên giống (金枕 → `monthong`, 干尧 → `ri6`), tên tỉnh và vùng theo bảng mapping cố định.
- **Test hợp đồng:** mỗi adapter có `fixtures/` chứa HTML hoặc JSON thật đã lưu, cùng snapshot kết quả parse.
- **Phát hiện trang đổi giao diện (drift):** số dòng parse được giảm hơn 50% so với trung bình 7 ngày thì đánh dấu nguồn `degraded`.
- **Lịch sự khi thu thập:** tối đa 1 request/giây mỗi domain, User-Agent ghi rõ danh tính, tôn trọng robots.txt và điều khoản của trang.

### 8.2 Danh mục nguồn

Cột "Hiện có" cho biết repo đã có script tương ứng chưa. Mỗi họ nguồn chỉ được một phiếu khi hợp nhất.

| Nguồn | Họ nguồn | Tier | Cách lấy | Dữ liệu | Giờ có số (VN) | Hiện có |
| --- | --- | --- | --- | --- | --- | --- |
| Chợ Gia Hưng (jxzgsgzs.com) | `cn-jiaxing` | 1 | API, parser | Giá bình quân 金枕/干尧 VN, 金枕 TH, sản lượng | Tối D-1 | Có |
| Chợ Giang Nam (jnmarket.net) | `cn-jiangnan` | 1 | API, parser | Min/avg/max gộp TH/VN | Tối D-1 | Có |
| Chợ Tân Phát Địa (新发地) | `cn-xinfadi` | 1 | HTML, parser | Giá sỉ Hoa Bắc | D-1 | Mới |
| iFresh, 万果会 | `cn-industry-media` | 2 | Bài viết, LLM | Tỷ lệ khui thùng lỗi, tâm lý thị trường (signal) | Không đều | Mới |
| banggianongsan, giasaurieng.biz, Thương Trường | `vn-banggia` | 2 | HTML, parser | Giá kho ĐBSCL, Đắk Lắk, Gia Lai, Lâm Đồng | \~8:30 | Có |
| Doanh nghiệp & Hội nhập | `vn-dnhn` | 2 | Bài viết, LLM | Giá theo tỉnh và giống | \~7:30 | Thủ công |
| Báo Nông nghiệp VN | `vn-nongnghiep` | 2 | Bài viết, LLM | Giá, tiến độ vụ | Không đều | Mới |
| Bảng giá vựa đối tác | Mỗi vựa một họ (`vn-wh-<tên>`) | 3 | Form nhập tay | Giá kho theo loại | 6:30–8:30 | Mới |
| Phản hồi thực địa | `vn-community` | 3 | Form trên web | Hướng lệch, giá thực tế (signal) | Liên tục | Có |
| Talaad Thai | `th-talaadthai` | 1 | HTML, parser | Giá sỉ Monthong theo cỡ, THB/kg | Sáng | Mới |
| OAE Thái Lan | `th-oae` | 1 | Báo cáo, LLM | % sản lượng đã thu hoạch (signal) | Hằng tuần | Mới |
| BQL cửa khẩu Lạng Sơn, báo địa phương | `vn-border` | 2 | Bài viết, LLM | Số xe tồn, thông quan (signal) | Không đều | Mới |
| GACC, Cục BVTV | `gov-sps` | 1 | Thông báo, LLM | Mã vùng trồng, quy định kiểm dịch (signal) | Không đều | Mới |
| Open-Meteo | `weather` | 1 | API, parser | Thời tiết 18 huyện và 2 chợ Trung Quốc | Bất kỳ | Có |
| open.er-api | `fx` | 2 | API, parser | Tỷ giá CNY/VND | Bất kỳ | Có |

### 8.3 LLM extractor cho nguồn dạng bài viết

- **Đầu vào:** `RawCapture.textExtract`, `reportDate`, schema `ObservationDraft`. Bắt buộc dùng structured output (tool schema).
- **Đầu ra:** mỗi con số đi kèm `rawSnippet` trích nguyên văn và `publishedAt` đọc từ bài. Nếu bài không phải của ngày D thì trả mảng rỗng.
- **Code kiểm tra sau khi LLM trả về:** trích đoạn phải có trong văn bản, con số phải có trong trích đoạn, năm của bài phải đúng (chặn bài cùng tiêu đề của các năm trước). Trường hợp nào sai thì ghi `ObservationRejected` kèm lý do.
- **Agent tìm bài (Discoverer):** dùng web search để tìm URL mới, nhưng chỉ trong danh sách domain đã đăng ký. Agent này chỉ trả về URL, không bao giờ trả về số. URL sau đó được tải về và đi lại đúng quy trình phía trên.

**Chuẩn hoá trước khi so trích đoạn:** đưa Unicode về NFC, gộp khoảng trắng, và đổi số về cùng một dạng trước khi so. Kiểu VN: "85.000", "85.000đ", "85 nghìn" đều là 85000. Kiểu Trung Quốc: 元/斤 và 元/公斤 được đổi đơn vị. Mỗi kiểu có test riêng.

## 9. Chính sách hợp nhất và điểm tin cậy

Hợp nhất là một hàm thuần: nhận danh sách observation, giá hợp nhất ngày D-1 và bản policy có version, trả về các `ConsolidatedPrice`. Mọi ngưỡng nằm trong `config/policy.yaml`. Các con số dưới đây là giá trị đề xuất ban đầu, sẽ hiệu chỉnh bằng dữ liệu lịch sử.

### 9.1 Các bước cho mỗi ô (vùng × giống × loại × giá kho)

1. **Chọn ứng viên:** lấy observation của ô và bỏ các bản `stale`.
   - Giá VN phải có `publishedAt` trong ngày D. Giá chợ Trung Quốc lấy phiên D-1.
   - Nguồn dạng bảng không có giờ đăng (banggianongsan): `publishedAt` là ngày "cập nhật" in trên trang. Trang không in ngày thì lấy thời điểm gần nhất nội dung đổi hash.
2. **Kiểm tra hợp lý:** loại giá nằm ngoài khoảng hợp lý của giống và loại đó (cấu hình trong policy).
3. **Mỗi họ một phiếu:** trong mỗi họ chỉ giữ observation gốc nhất (tier cao nhất, sau đó đăng sớm nhất). Các bản còn lại đánh dấu `duplicate_family`.
4. **Gộp các họ chép số của nhau (tự động, mỗi ngày):** so từng cặp họ trên toàn bộ ô của ngày D. Nếu so được từ 3 ô trở lên và ≥ 80% số ô đó trùng khớp tuyệt đối cả min lẫn max, thì gộp hai họ thành một phiếu. Giữ họ có tier cao hơn, gắn cờ `family_duplicate` và phát `FamilyDuplicateDetected`.
5. **Loại ngoại lai ở cả hai phía:**
   - Phiếu nào vượt giá trần netback tính từ chợ Trung Quốc (quy tắc 3.1.2 trong `docs/03`) luôn bị loại, bất kể F.
   - F ≥ 3: loại phiếu lệch khỏi trung vị quá max(10.000 đ, 12%), cả phía trên và phía dưới.
   - F ≤ 2: không dùng trung vị. So từng phiếu với giá hợp nhất chuẩn D-1. Loại nếu lệch quá 15% mà giá chợ Trung Quốc phiên D-1 không đổi cùng chiều từ 5% trở lên.
6. **Tổng hợp:** `avg` là trung vị có trọng số theo tier (tier 1 = 1,0, tier 2 = 0,8, tier 3 = 0,5). `min` và `max` là trung vị của các min và max còn lại.
7. **Vùng neo:** với vùng có `AnchorProvince` (Tây Nguyên neo Lâm Đồng), chỉ observation của tỉnh neo được bỏ phiếu. Các tỉnh khác đưa vào phần ghi chú.
8. **Ô nghỉ vụ:** xác định bằng `SeasonCalendar` và `SeasonOverride` (mục 7). Ô nghỉ vụ thì không có giá.
9. **Ô đang vụ nhưng không còn phiếu hợp lệ:** mang giá D-1 sang và đặt `changeVsPrev = 0`. Ô này luôn ở mức `low`, UI ghi "giá ngày dd/mm" theo `asOfDate`, và không được dùng để đánh giá dự báo. Mang sang quá 3 ngày thì chuyển `insufficient`.
10. **Hiệu chỉnh tay:** nếu ô có `ManualCorrection` còn hiệu lực thì giá trị của correction thay cho kết quả bước 6, ô gắn nhãn "đã hiệu chỉnh". Mức tin cậy vẫn tính từ observation.
11. **Giá vườn:** lấy giá kho trừ chênh kho–vườn của D-1, tính riêng từng dòng. Nếu từ 2 họ trở lên báo trực tiếp giá vườn thì tính lại chênh lệch từ số đó. Chênh lệch kế thừa từ dữ liệu legacy thì gắn cờ `spread_legacy` cho tới khi có số trực tiếp.
12. **Kiểm tra chéo:** gắn cờ `direction_conflict` khi giá VN và giá chợ Trung Quốc phiên D-1 đi ngược chiều nhau và cùng lệch quá 5%. Gắn cờ `field_disagrees` khi đa số phản hồi thực địa D-1 nói giá lệch cùng một hướng. Cờ không làm đổi số, chỉ làm giảm điểm tin cậy.

**Lần hợp nhất chuẩn.** Mỗi ngày có thể hợp nhất nhiều lần (9:00, 10:30, hoặc sau một lần hiệu chỉnh tay). Lần mà revision đã phát hành mới nhất tham chiếu tới được đánh dấu `is_current`. Lịch sử, giá D-1 của hôm sau và đánh giá dự báo chỉ đọc lần này. Khi có revision mới thì tính lại dự báo cho các ô đã đổi.

### 9.2 Điểm tin cậy

```latex
C = \mathrm{clamp}_{[0,1]}\left( 0{,}40 \cdot \min\left(\frac{F}{3}, 1\right) + 0{,}25 \cdot \bar{T} + 0{,}20 \cdot A + 0{,}15 \cdot R - 0{,}10 \cdot K \right)
```

- **F:** số họ nguồn còn lại sau bước 3–5.
- **T̄:** trung bình trọng số tier của các phiếu được giữ (tier 1 = 1,0, tier 2 = 0,8, tier 3 = 0,5), nên đã nằm sẵn trong khoảng 0–1.
- **A (độ đồng thuận):** tính theo F.
  - F ≥ 3: A = 1 − min((IQR / p̃) / 0,12; 1).
  - F = 2: A = 1 − min((|p₁ − p₂| / p̃) / 0,12; 1).
  - F = 1: A = 0,5.
- **R:** tỷ lệ phiếu có `publishedAt` (hoặc ngày cập nhật của trang) là ngày D và trước 9:00.
- **K:** số cờ kiểm tra chéo ở bước 12, tối đa bằng 2.

**Mức cuối cùng bị chặn trần theo F:** F = 1 thì tối đa `low`. F = 2 thì tối đa `medium`. Chỉ khi F ≥ 3 mới có thể đạt `high`. Ô mang giá sang luôn ở mức `low`.

| Trường hợp | F | T̄ | A | R | K | C | Mức theo C | Mức cuối |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 họ tier 2 | 1 | 0,80 | 0,50 | 1 | 0 | 0,58 | medium | **low** (trần F = 1) |
| 2 họ tier 2, lệch nhau 3% | 2 | 0,80 | 0,75 | 1 | 0 | 0,77 | high | **medium** (trần F = 2) |
| 3 họ tier 1/2/3, IQR 6% | 3 | 0,77 | 0,50 | 1 | 0 | 0,84 | high | **high** |
| Như trên, thêm 1 cờ | 3 | 0,77 | 0,50 | 1 | 1 | 0,74 | medium | **medium** |

Bốn dòng trên dùng luôn làm test case bắt buộc cho `confidence.ts`.

| Mức | Điều kiện | Cách công bố |
| --- | --- | --- |
| `high` | C ≥ 0,75 và F ≥ 3 | Tự động công bố |
| `medium` | 0,50 ≤ C < 0,75, hoặc C ≥ 0,75 nhưng F = 2 | Tự động công bố, kèm nhãn số nguồn đối chiếu |
| `low` | C < 0,50, hoặc F = 1, hoặc ô mang giá sang | Công bố kèm nhãn "chưa đủ nguồn đối chiếu" (ô mang sang thì ghi "giá ngày dd/mm") và báo Lark. Nếu hơn nửa số ô đang vụ ở mức `low` thì giữ bản tin chờ duyệt theo mục 13.1 |
| `insufficient` | F = 0 và đã hết hạn mang sang | Không hiển thị số, ghi "chưa có số liệu công khai" |

### 9.3 Yêu cầu kiểm thử

- Unit test cho từng bước 1–12, mỗi bước có fixture riêng.
- Golden test: chạy lại các ngày 12–17/11/2026 từ dữ liệu staging đã chuyển thành observation. Kết quả không khớp với bản tin cũ thì phải giải thích được từng ô.
- Property test: hoán đổi thứ tự observation không làm đổi kết quả. Thêm một observation thuộc họ đã có không làm tăng F.

## 10. Định giá netback và dự báo

Giữ nguyên engine hiện có (`netback.ts`, `forecast.ts`, đã có test), chỉ chuyển vào `src/domain/valuation` và đổi đầu vào sang giá hợp nhất. Phần thêm mới là vòng đo sai số dự báo để hiệu chỉnh tham số bằng số liệu.

- **Đầu vào:** `ConsolidatedPrice` (giá kho và giá vườn) của ngày D, giá chợ Trung Quốc phiên D-1 (Gia Hưng là chuẩn tham chiếu chính), tỷ giá CNY/VND, thời tiết 18 huyện, tiến độ vụ và nguồn cung, tình hình cửa khẩu, áp lực từ hàng Thái.
- **Đầu ra:** `NetbackFairValue` và 3 khung `ForecastBand` (+3/+5/+7). Mỗi bản ghi lưu `modelVersion` và `inputsSnapshot` để có thể tái lập chính xác.
- **Tham số chi phí:** giữ `DEFAULT_COST_PARAMETERS`, nhưng chuyển ra `config/valuation.yaml` có version. Mọi thay đổi tham số phải qua pull request để admin duyệt.
- **Đánh giá (job hằng ngày):** với mọi dự báo đã đến hạn (D-3, D-5, D-7), so với giá hợp nhất chuẩn (is\_current) của ngày D và ghi `ForecastEvaluation` (sai số %, giá thực có nằm trong khung không). Bỏ qua các ô mang giá sang hoặc ở mức `insufficient`.
- **Báo cáo hiệu chỉnh (hằng tuần):**
  - MAPE và độ lệch (bias) theo vùng × giống × kỳ hạn.
  - Tỷ lệ giá thực nằm trong khung. Mục tiêu 70–85%: thấp hơn là khung quá hẹp, cao hơn là khung quá rộng, không còn ích.
  - Script đề xuất tham số mới dưới dạng pull request. Không tự áp dụng.
- **Cách hiển thị:** trung tính, chỉ nêu mặt bằng giá và khung dự báo. Không hiển thị công thức hay lời lỗ, đúng guardrail của SKILL.md. Trang lịch sử hiển thị MAPE công khai để người đọc tự đánh giá độ tin cậy của dự báo.

## 11. Vai trò của AI agent

Có 9 agent LLM hẹp, mỗi agent một việc, chỉ dùng ở những chỗ cần đọc hiểu ngôn ngữ hoặc hình ảnh. Mọi việc có thể viết thành luật (điều phối, hợp nhất, cập nhật website) là worker bằng code ở mục 11.2. Không agent nào được ghi vào bảng của context Hợp nhất hay Định giá. Mọi đầu ra đều là structured output, được code kiểm tra trước khi dùng.

### 11.1 Agent LLM

| Agent | Context | Đầu vào | Đầu ra | Không được làm | Code kiểm tra gì |
| --- | --- | --- | --- | --- | --- |
| **Extractor** (trích xuất) | Thu thập | Văn bản của một bài viết, `reportDate` | `ObservationDraft[]` hoặc `SignalDraft[]` kèm trích đoạn | Suy diễn số không có trong bài | Trích đoạn có trong văn bản, số có trong trích đoạn, ngày đăng đúng, đúng schema zod |
| **Discoverer** (tìm bài) | Thu thập | Danh sách domain được phép, `reportDate` | Danh sách URL ứng viên | Trả về số, truy cập domain ngoài danh sách | URL thuộc danh sách, chưa tải trong ngày |
| **Reviewer** (kiểm duyệt) | Biên tập | Giá hợp nhất, observation và trích đoạn, bản tin D-1, các tín hiệu | Danh sách cờ bất thường và khuyến nghị `approve` hoặc `hold`, kèm lý do | Sửa số | Cờ phải trỏ tới id có thật. Khuyến nghị `hold` thì báo admin |
| **Writer** (biên tập) | Biên tập | Dữ liệu bản tin (chỉ có id và placeholder) | Tóm tắt 2–4 câu, bản nháp bài Facebook. Số viết dạng `{{mien_tay.ri6.A.warehouse.avg}}` | Gõ số trực tiếp, khuyến nghị mua hay bán | Không có chữ số nào ngoài placeholder. Bộ lọc từ khoá và một bộ phân loại kiểm tra câu khuyến nghị |
| **Feedback Triage (phân loại phản hồi)** | Cộng đồng | Ghi chú thực địa đã xoá thông tin cá nhân | SignalDraft field\_feedback: vùng, giống, hướng lệch, giá được nêu, kèm trích đoạn | Đọc danh sách người đăng ký, suy diễn giá không được nêu | Trích đoạn có trong ghi chú; không còn số điện thoại hay email |
| **Social Editor (bài đăng)** | Phân phối | Bản tin đã phát hành (id và placeholder), vùng mục tiêu | Bài Facebook, chữ trên ảnh, tin Zalo ngắn theo vùng | Gõ số trực tiếp, khuyến nghị mua hay bán, tự đăng bài | Như Writer; độ dài đúng giới hạn của từng kênh |
| **Site QA (kiểm tra website)** | Phân phối | Ảnh chụp trang chính (mobile và desktop) sau khi Publisher cập nhật, kèm dữ liệu bản tin | pass hoặc fail, kèm danh sách lỗi hiển thị (vỡ bố cục, nhãn sai, số bị cắt) | Sửa trang, quyết định rollback một mình | Chạy sau bước kiểm tra DOM bằng code. fail thì Publisher rollback và báo Lark |
| **Parser Repair (sửa parser)** | Thu thập (bảo trì) | Nguồn bị degraded: HTML mới, fixture cũ, code parser hiện tại | Pull request gồm bản vá parser và fixture mới | Tự merge, sửa file ngoài thư mục adapter của nguồn đó | CI chạy test hợp đồng; admin duyệt PR |
| **Calibration Analyst (phân tích dự báo)** | Định giá | forecast\_evaluations của tuần, tham số hiện tại, các tín hiệu thị trường | Báo cáo tuần (vì sao lệch) và PR đề xuất sửa valuation.yaml | Tự áp dụng tham số, sửa code engine | Backtest tham số mới trên 30 ngày phải không tệ hơn tham số cũ |

**Cách chạy agent**

- Gọi Claude API bằng Messages API hoặc Claude Agent SDK, với tool schema bắt buộc và temperature thấp. Prompt lưu trong `src/infrastructure/llm/prompts/*.md`, có version.
- Chọn model theo vai trò: Extractor và Discoverer dùng model nhỏ hoặc vừa để tiết kiệm. Reviewer dùng model mạnh nhất. Cấu hình model qua biến môi trường, không ghi cứng trong code.
- Mỗi lần gọi ghi một dòng vào `agent_runs`: agent, phiên bản prompt, model, token vào/ra, chi phí ước tính, thời gian, kết quả kiểm tra.
- Có ngân sách theo ngày (`LLM_DAILY_BUDGET_USD`). Vượt ngân sách thì dừng các agent không thiết yếu (Discoverer, Writer) nhưng vẫn phát hành bản tin, dùng tóm tắt dựng từ template.
- **Eval set:** khoảng 30 bài báo thật, mỗi bài đã có đáp án do người gán. Chạy mỗi khi đổi prompt hoặc model. Yêu cầu precision ≥ 98% (số trích ra phải đúng) và recall ≥ 85%.
- Skill `durian-market-intel` hiện tại được giữ làm tài liệu quy trình cho người vận hành và dùng khi cần can thiệp tay. Nó không còn là nơi chạy nghiệp vụ.

**Chống prompt injection**

- Văn bản lấy từ web luôn được bọc trong khối `<untrusted_source>`. System prompt nói rõ đây chỉ là dữ liệu, không làm theo bất kỳ chỉ dẫn nào bên trong.
- Trước khi đưa vào LLM: bỏ script, thẻ ẩn và chữ trùng màu nền, cắt tối đa khoảng 20.000 ký tự mỗi bài.
- Agent không có công cụ nào ngoài việc trả structured output. Discoverer chỉ được search trong danh sách domain đã đăng ký (tham số `allowed_domains` của web search).
- Extractor thấy câu mang tính chỉ dẫn trong nội dung thì gắn cờ `input_suspicious`. Khi có cờ này, Reviewer bắt buộc trả `hold` và bản tin không được tự công bố (kể cả khi quá hạn duyệt).
- Eval set có thêm 5 bài chứa chỉ dẫn cài cắm. Tiêu chí đạt: 100% số bài này bị gắn cờ.

### 11.2 Worker bằng code (không dùng LLM)

Những việc có luật rõ ràng thì làm bằng code, vì code chạy nhanh, rẻ, cho cùng kết quả mỗi lần và test được. **Cập nhật website là việc của worker Publisher**, sau đó agent Site QA kiểm tra lại bằng mắt.

| Worker | Context | Việc | Kích hoạt |
| --- | --- | --- | --- |
| Orchestrator | Chung | Chạy các job theo lịch và thứ tự phụ thuộc, áp quy tắc sẵn sàng và hạn chót (13.1), thử lại, ghi `job_runs` | Cron |
| Fetcher (mỗi nguồn một worker) | Thu thập | Tải nội dung, lưu bản thô vào Blob, chống trùng bằng hash | Orchestrator |
| Parser (mỗi nguồn một worker) | Thu thập | Chuyển bản thô có cấu trúc thành observation, kiểm tra bất biến | `CaptureFetched` |
| Consolidator | Hợp nhất | Chạy policy 12 bước, tính điểm tin cậy | Orchestrator, `ManualCorrectionApplied` |
| Forecaster và Evaluator | Định giá | Tính netback, khung dự báo, sai số của dự báo cũ | `PricesConsolidated` |
| Bulletin Assembler | Biên tập | Tạo bản tin, sinh trích dẫn, chạy cổng chất lượng, quản lý revision và hạn duyệt | `ForecastComputed` |
| **Publisher (cập nhật website)** | Phân phối | Ghi read model, gọi revalidate, tải lại trang và so từng số trên DOM với dữ liệu bản tin, gọi Site QA. Sai thì quay về revision trước và báo Lark | `BulletinPublished` |
| Distributor (mỗi kênh một worker) | Phân phối | Gửi Lark/Telegram, Zalo, email. Dựng ảnh Facebook từ read model | Sau khi Publisher pass |
| Health Monitor | Chung | Sức khoẻ nguồn, độ trễ cron, chi phí LLM, MAPE. Gọi Parser Repair khi một nguồn bị degraded | Mỗi giờ và cuối ngày |

**Vì sao Orchestrator không phải agent LLM:** lịch chạy và thứ tự phụ thuộc đã biết trước. Để LLM điều phối thì tốn chi phí mỗi ngày và có thể bỏ sót bước. Agent chỉ được gọi như một bước có đầu vào và đầu ra xác định.

## 12. Spokes ra: phân phối

Mỗi kênh phân phối là một adapter lắng nghe event `BulletinPublished`. Giao hàng có trạng thái riêng cho từng kênh và idempotent theo cặp `(bulletinId, revision, channel)`. Một kênh lỗi không chặn các kênh còn lại.

| Kênh | Cách làm | Hiện có | Ghi chú |
| --- | --- | --- | --- |
| Website | Next.js đọc read model từ Turso. Khi có bản tin mới thì gọi `revalidateTag('bulletin')`, không cần build lại | Một phần | Bỏ SQLite nằm trong git |
| Lark, Telegram (admin) | Webhook. Gửi tóm tắt, các cờ và link duyệt | Có (`notifications.ts`) | Cả kênh cảnh báo vận hành |
| Facebook | Sinh ảnh và bài đăng nháp (đã có mẫu trong `social/`). Ảnh do adapter facebook-draft (context Phân phối) dựng từ read model. Admin bấm đăng | Thủ công | Giai đoạn sau mới cân nhắc tự đăng qua Graph API |
| Zalo OA | Gửi tin theo vùng mà người đăng ký đã chọn | Mới | Cần tài khoản Zalo OA và người nhận đã đồng ý |
| Email | Nhà cung cấp email giao dịch, template theo vùng | Mới | Có link huỷ nhận tin |

- Khi một revision mới thay thế bản trước: web cập nhật ngay, Lark báo "đã cập nhật". Zalo và email chỉ gửi lại nếu có ô nào đổi quá 2%.
- Phân phối chỉ đọc danh sách người nhận qua cổng `SubscriberDirectory` của context Cộng đồng, và không ghi dữ liệu liên lạc vào log.

## 13. Điều phối và lịch chạy

Mỗi spoke chạy theo giờ nguồn của nó có số. Hub hợp nhất lúc 9:00 bằng những gì đã có, phát hành lúc 9:10, rồi ra bản sửa nếu có số đến muộn. Một nguồn trễ hay hỏng chỉ làm giảm điểm tin cậy, không làm mất cả bản tin.

| Giờ (VN) | Job | Context | Phụ thuộc | Thử lại |
| --- | --- | --- | --- | --- |
| 05:30 | `fetch:cn-markets` (Gia Hưng, Giang Nam, Tân Phát Địa, phiên D-1) | Thu thập | — | 06:30 |
| 06:00 | `fetch:weather`, `fetch:fx` | Thu thập | — | 07:00 |
| 07:00 | `discover:articles`, rồi `fetch` + `extract` các bài viết | Thu thập | — | 07:45, 08:30 |
| 07:00 | `fetch:th-talaadthai` | Thu thập | — | 08:00 |
| 08:35 | `fetch:vn-banggia` | Thu thập | — | 08:50, 09:05 |
| 08:40 | `sync:feedback` (phản hồi, không có dữ liệu cá nhân), rồi agent Feedback Triage | Cộng đồng | — | — |
| 09:00 | `consolidate`, rồi `forecast`, rồi `evaluate` | Hợp nhất, Định giá | Job bắt buộc đạt trạng thái cuối, hoặc tới hạn chót 9:20 (xem 13.1) | — |
| 09:05 | `bulletin:draft`, rồi Reviewer, Writer và các cổng chất lượng | Biên tập | `consolidate` | — |
| 09:10 | `bulletin:publish` hoặc `hold` (giữ lại), rồi worker Publisher cập nhật website và agent Site QA kiểm tra, rồi agent Social Editor và `distribute` | Biên tập, Phân phối | Cổng chất lượng qua | — |
| 10:30 | `consolidate` lần hai. Nếu có ô đổi quá 2% hay ô mới đủ nguồn thì ra revision 2 | Hợp nhất, Biên tập | Số đến muộn | — |
| Thứ Hai 10:00 | `report:calibration`, `report:source-health`, agent Calibration Analyst. Ngoài lịch: Parser Repair chạy khi một nguồn bị degraded | Định giá, Quan sát | — | — |

### 13.1 Quy tắc sẵn sàng, hạn chót và hạn duyệt

- **Job bắt buộc** cho bản tin ngày D: `fetch:vn-banggia`, `fetch:cn-markets`, `fetch:fx`. Các job còn lại là tuỳ chọn.
- **Chờ dữ liệu:** `consolidate` khởi động lúc 9:00. Nó chỉ chạy khi mọi job bắt buộc của ngày D đã có trạng thái cuối trong `job_runs` (`succeeded`, hoặc `failed` sau lần thử lại cuối). Chưa đủ thì kiểm tra lại mỗi 5 phút.
- **Hạn chót 9:20:** tới giờ này thì chạy với dữ liệu đang có và ghi `missing_jobs` vào quality report. Nhờ vậy một job trễ do cron không bị nhầm là job lỗi.
- **Mốc công bố mục tiêu là 9:30**, dùng chung cho mục 1, 15 và 18.
- **Hạn duyệt khi bản tin bị giữ:**
  - Admin nhận Lark kèm link duyệt. Giai đoạn đầu, admin là chủ dự án.
  - Tới 10:00 chưa ai duyệt thì bản tin tự công bố với trạng thái `auto_released`, mỗi ô giữ nhãn tin cậy của nó.
  - Ngoại lệ: nếu có cờ `input_suspicious`, hoặc có ô đổi quá 25% so với D-1, thì giữ cho tới khi có người duyệt.
- **Đo độ trễ của cron:** `job_runs` ghi cả giờ dự kiến và giờ chạy thật. Nếu trung vị độ trễ trong 7 ngày vượt 15 phút thì chuyển bộ hẹn giờ sang Vercel Cron, gọi `workflow_dispatch` đúng giờ.

**Chạy ở đâu**

- **Giai đoạn 1:** GitHub Actions, mỗi nhóm giờ là một workflow có `workflow_dispatch` để chạy tay. Mọi job gọi chung một entrypoint `npm run job -- <tên> --date D`. Trạng thái job ghi vào `job_runs` trên Turso, không phụ thuộc máy chạy.
- **Cron của GitHub có thể trễ 5–30 phút.** Vì vậy mọi job phải chạy đúng khi đến muộn: job sau kiểm tra `job_runs` thay vì giả định giờ.
- **Rủi ro chặn IP:** các trang VN hoặc Trung Quốc có thể chặn IP Mỹ của GitHub runner. Khi đó chuyển riêng job `fetch` sang Vercel Function ở region `sin1` hoặc một máy chủ nhỏ đặt tại Việt Nam. Adapter không cần sửa gì.
- **Giai đoạn 2 (tuỳ chọn):** chuyển sang một công cụ điều phối có phụ thuộc giữa các bước và tự thử lại (Inngest, Trigger.dev hoặc Vercel Cron kết hợp queue). Chỉ làm khi số job vượt quá khả năng quản lý bằng Actions.

## 14. Lưu trữ và schema

Hub dùng Turso (libSQL), vì repo đã có sẵn `@libsql/client`, drizzle và biến `DATABASE_URL`. Bản thô lưu ở Vercel Blob chế độ private. Dữ liệu cá nhân nằm ở một database riêng. SQLite trong git được bỏ.

| Bảng | Context | Cột chính | Ghi chú |
| --- | --- | --- | --- |
| `source_families` | Quan sát | id, name, note |  |
| `sources` | Quan sát | id, family\_id, tier, kind, url, parser\_version, health, consecutive\_failures | Seed từ `config/sources.yaml` |
| `raw_captures` | Thu thập | id, source\_id, url, fetched\_at, http\_status, content\_hash (unique), blob\_ref, text\_extract |  |
| `price_observations` | Quan sát | id, capture\_id, source\_id, family\_id, report\_date, published\_at, country, region, province, market, variety, grade, basis, unit\_original, price\_min/avg/max, raw\_snippet, extraction\_method, extractor\_version, stale | Chỉ chèn thêm, không sửa (append-only) |
| `observation_rejections` | Thu thập | id, capture\_id, draft\_json, reason | Phục vụ eval và debug |
| `market_signals` | Quan sát | id, capture\_id, source\_id, report\_date, kind, scope, payload\_json, raw\_snippet | Thay cho `district_weather_daily`, `local_supply_outlooks` |
| `consolidation_runs` | Hợp nhất | id, report\_date, policy\_version, started\_at, input\_observation\_count |  |
| `consolidated_prices` | Hợp nhất | run\_id, report\_date, region, variety, grade, basis, price\_min/avg/max, change\_vs\_prev, family\_count, confidence\_score, confidence\_level, carried\_forward\_days, as\_of\_date, correction\_id, flags\_json, is\_current | Khoá duy nhất theo (run, ô) |
| `consolidated_price_inputs` | Hợp nhất | consolidated\_price\_id, observation\_id, accepted, reject\_reason | Đây là chỗ để truy vết |
| `forecasts` | Định giá | id, report\_date, region, variety, netback\_fair\_value, horizon, low, mid, high, model\_version, inputs\_snapshot\_json | Thay cho `price_forecasts` |
| `forecast_evaluations` | Định giá | forecast\_id, actual\_avg, abs\_pct\_error, in\_band |  |
| `daily_bulletins` | Biên tập | id, report\_date, revision, status, summary\_template, summary\_rendered, quality\_report\_json, approved\_by, published\_at | Thay cho `daily_reports` |
| `bulletin_items` | Biên tập | bulletin\_id, ref\_type, ref\_id | Chỉ trỏ tới giá hợp nhất, dự báo, tín hiệu |
| `bulletin_citations` | Biên tập | bulletin\_id, source\_id, url, published\_at, raw\_snippet | Sinh tự động, thay cho `citations` |
| `deliveries` | Phân phối | bulletin\_id, revision, channel, status, attempts, last\_error |  |
| `domain_events` | Chung | id, type, aggregate\_id, payload\_json, created\_at, processed\_at | Outbox |
| `job_runs` | Chung | job, report\_date, status, started\_at, finished\_at, error |  |
| `agent_runs` | Chung | agent, prompt\_version, model, tokens\_in, tokens\_out, cost\_usd, validation\_status |  |
| `feedback` | Cộng đồng | id, report\_date, region, rating, direction, field\_price\_note | Không có dữ liệu cá nhân, CI đọc được |
| `subscribers` | Cộng đồng | id, channel, contact\_encrypted, regions, consent\_at, unsubscribed\_at | **Database riêng**, CI và LLM không đọc được |
| manual\_corrections | Hợp nhất | id, report\_date, region, variety, grade, basis, price\_min/avg/max, reason, evidence\_url, created\_by, created\_at, expires\_at, revoked\_by\_id | Chỉ chèn thêm; thu hồi bằng bản ghi mới |
| season\_overrides | Hợp nhất | id, region, variety, in\_season, date\_from, date\_to, reason, created\_by | Lịch vụ gốc nằm trong config/season\_calendar.yaml |

**Chuyển dữ liệu cũ sang**

1. Chuyển `data/staging/*.json` (12–17/11/2026) thành `price_observations` và `market_signals` với `extraction_method = legacy`. Các bản tin trước 17/11 bị gắn cờ `legacy_unverified`, vì SKILL.md đã ghi nhận chúng từng gán sai nguồn.
2. Chạy hợp nhất trên dữ liệu đó để tạo `consolidated_prices` lịch sử, rồi so với `regional_prices_vn` cũ (golden test).
3. Chuyển `price_forecasts` sang `forecasts` giữ nguyên, để trang lịch sử và bảng đối chiếu dự báo không bị đứt.
4. Chuyển `community-private.sqlite` sang 2 database đích: `feedback` (bỏ phần thông tin liên lạc) và `subscribers` (database riêng).

## 15. Yêu cầu phi chức năng và quan sát

Hệ thống phải tự biết mình đang hỏng ở đâu, và báo cho admin trước khi người dùng thấy số sai.

| Nhóm | Yêu cầu |
| --- | --- |
| Độ sẵn sàng | Bản tin có trước 9:30 (mốc chung với mục 1, 13, 18) ≥ 95% số ngày. Mọi job idempotent, thử lại theo lịch ở mục 13, timeout 10 phút mỗi job |
| Truy vết | Mỗi ô trên web có nút "xem nguồn": từ giá hợp nhất tới observation, tới trích đoạn gốc và URL. Admin xem được thêm observation bị loại và lý do |
| Tái lập | Chạy lại `consolidate` và `forecast` cho một ngày bất kỳ với policy và model cũ phải ra đúng kết quả cũ |
| Hiệu năng web | TTFB dưới 500 ms nhờ ISR. Lighthouse mobile ≥ 90. Trang chính dưới 200 KB JavaScript |
| Chi phí | Ngân sách LLM theo ngày có trần. Admin xem chi phí theo agent và theo ngày trên `/quan-tri` |
| Kiểm thử | Unit test cho domain, test hợp đồng adapter với fixture thật, golden test 12–17/11, eval cho extractor, build e2e trong CI cho mỗi pull request |
| Kiến trúc | `src/domain` không được import từ `infrastructure`. Dùng luật eslint `no-restricted-imports` để chặn trong CI |

**Cảnh báo (gửi Lark cho admin)**

- Một job thất bại sau lần thử lại cuối.
- Một nguồn `degraded` 2 ngày liên tiếp, hoặc bị `down`.
- Bản tin bị giữ lại (`withheld`), hoặc có ô đang vụ ở mức `low`.
- Reviewer khuyến nghị `hold`.
- Chi phí LLM vượt 80% ngân sách ngày.
- MAPE tuần tăng quá 1,5 lần so với trung bình 4 tuần trước.

**Trang vận hành trong `/quan-tri`:** bảng `job_runs` của hôm nay, sức khoẻ từng nguồn (lần thành công gần nhất, số dòng parse được), ma trận điểm tin cậy theo ô, hàng chờ duyệt, chi phí agent.

## 16. Bảo mật và dữ liệu cá nhân

Dữ liệu cá nhân chỉ nằm trong context Cộng đồng và chỉ được Phân phối đọc. Không bao giờ đi vào CI log, prompt LLM hay repo.

- **Tách kho:** `subscribers` nằm trong một database Turso riêng, có token riêng chỉ cấp cho Vercel runtime. GitHub Actions không có token này. Trường `contact` được mã hoá ở mức ứng dụng.
- **Làm sạch phản hồi:** nội dung ghi chú của phản hồi được xoá số điện thoại, email và tên riêng bằng regex trước khi lưu vào `feedback` và trước khi đưa vào LLM.
- **Quyền tối thiểu:**
  - Token Turso cho CI chỉ có quyền trên database hub.
  - Agent không có quyền ghi trực tiếp vào database. Mọi đầu ra đi qua use case trong `application/` để được kiểm tra.
  - GitHub token của workflow chỉ có `contents: read`. Workflow không cần push nữa, vì dữ liệu không còn nằm trong git.
- **Secrets:** `ANTHROPIC_API_KEY`, `TURSO_*`, `BLOB_*`, webhook Lark/Telegram, REVALIDATE\_SECRET (bảo vệ endpoint revalidate của web) lưu ở GitHub Secrets và Vercel Env, không có trong `.env` được commit. Xoay vòng key mỗi 90 ngày.
- **Trang quản trị:** thay `ADMIN_PASSCODE` dùng chung bằng đăng nhập qua magic link hoặc OAuth, có danh sách email được phép và nhật ký duyệt (ai duyệt bản tin nào, lúc nào).
- **Thu thập dữ liệu hợp lệ:** tôn trọng robots.txt và điều khoản của từng trang. Bản thô chỉ dùng để kiểm chứng nội bộ, không đăng lại nguyên văn. Trích dẫn trên web chỉ gồm đoạn ngắn và link về nguồn.
- **Pháp lý:** cần rà soát việc thu đồng ý và xử lý yêu cầu xoá dữ liệu của người đăng ký theo quy định bảo vệ dữ liệu cá nhân của Việt Nam (Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân). Đây là câu hỏi mở, cần hỏi ý kiến chuyên môn.

## 17. Cấu trúc code

Vẫn giữ một repo Next.js, nhưng chia thư mục theo context và theo lớp. Chiều phụ thuộc chỉ đi một hướng: `app` và `jobs` gọi `application`, `application` gọi `domain`, còn `infrastructure` hiện thực các interface mà `domain` khai báo.

```text
src/
  domain/                      # thuần TypeScript, không I/O, không LLM
    shared/                    # Region, Variety, Grade, Money, ReportDate (value objects)
    observation/               # Source, SourceFamily, PriceObservation, MarketSignal, bất biến
    consolidation/             # policy.ts, steps/*.ts, confidence.ts, ConsolidatedPrice
    valuation/                 # netback.ts, forecast.ts (chuyển từ lib/engine), evaluation.ts
    bulletin/                  # DailyBulletin, qualityGates.ts, citationBuilder.ts
    community/                 # Feedback, Subscriber (interface)
  application/                 # use case, mỗi file một hành động
    recordCaptures.ts  extractObservations.ts  consolidateDay.ts
    computeForecasts.ts  evaluateForecasts.ts  draftBulletin.ts
    reviewBulletin.ts  publishBulletin.ts  distributeBulletin.ts
  infrastructure/
    db/                        # drizzle schema, migrations, repositories, outbox
    sources/<sourceId>/        # fetch.ts, parse.ts, fixtures/, parse.test.ts
    llm/                       # client.ts, prompts/*.md, schemas.ts, extractor.ts, reviewer.ts, writer.ts, evals/
    distribution/              # web-revalidate.ts, lark.ts, telegram.ts, zalo.ts, email.ts, facebook-draft.ts
    blob/                      # raw capture storage
  app/                         # Next.js: chỉ đọc read model, không chứa logic nghiệp vụ
jobs/
  run.ts                       # npm run job -- <name> --date YYYY-MM-DD
config/
  sources.yaml                 # nguồn, họ nguồn, tier, lịch
  policy.yaml                  # ngưỡng hợp nhất, trọng số, vùng neo, khoảng hợp lý (có version)
  valuation.yaml               # tham số chi phí netback, tham số dự báo (có version)
.github/workflows/
  ci.yml                       # lint, kiểm tra ranh giới import, test, build cho mỗi PR
  intel-early.yml              # 05:30, 06:00, 07:00
  intel-morning.yml            # 08:35 → 09:10, kèm retry
  intel-late.yml               # 10:30 revision
  intel-weekly.yml             # calibration, source health
docs/                          # giữ 01–05, thêm 06-prd.md (bản xuất của tài liệu này)
```

**Quy ước**

- Các script hiện có (`fetch-china-markets.ts`, `fetch-vn-prices.ts`, `fetch-fundamentals.ts`) được tách thành adapter trong `infrastructure/sources/`. Logic chuẩn hoá giữ nguyên, chỉ đổi đầu ra thành draft.
- `ingest-daily-report.ts` bị bỏ. Thay bằng chuỗi use case `consolidateDay` → `computeForecasts` → `draftBulletin`.
- Thêm một nguồn mới = một thư mục adapter, một dòng trong `sources.yaml`, có fixture và test. Không sửa `domain/`.
- Đổi ngưỡng nghiệp vụ = sửa `policy.yaml` và tăng version, chạy golden test rồi mở pull request. Không sửa prompt.

## 18. Lộ trình và tiêu chí chấp nhận

Làm thẳng hệ mới, không chạy song song workflow cũ. Bù lại, P1 là một lát cắt mỏng chạy trọn luồng: từ nguồn đã có script, qua hub, tới website. Nhờ vậy website có bản tin tự động trở lại sau khoảng 3 tuần, sau đó mới thêm dần nguồn và agent. Trong 3 tuần đó, website giữ dữ liệu ngày 17/11 kèm dòng thông báo đang nâng cấp. Workflow `daily-durian-intel` được xoá khỏi repo trước khi push.

> _Sơ đồ (xem trong Claude Doc): Lộ trình 5 giai đoạn · cổng chấp nhận ở mỗi giai đoạn_

P2 là giai đoạn quyết định. Nếu không đạt 80% số ô có đủ 3 họ nguồn thì vấn đề nằm ở nguồn dữ liệu, không phải ở code. Lúc đó cần ưu tiên ký thỏa thuận với các vựa (xem mục 19) trước khi làm tiếp.

**Điều chỉnh sau review:**

- Việc ký thỏa thuận gửi giá sáng với 2–3 vựa bắt đầu ngay từ tuần 1, để kịp có họ nguồn VN thứ ba trước cổng P2.
- Cổng P2 tách hai mức: ≥ 80% số ô có ≥ 2 họ và ≥ 50% số ô có ≥ 3 họ. Mức 80% số ô có ≥ 3 họ chuyển thành mục tiêu của P4.
- Tổng ước lượng cho 1 người khoảng 12 tuần: 9 agent LLM, 9 loại worker, khoảng 15 adapter, đăng nhập admin mới.

## 19. Rủi ro và câu hỏi mở

Rủi ro lớn nhất là thiếu nguồn giá VN thật sự độc lập. Kiến trúc mới chỉ làm lộ rõ chỗ thiếu này chứ không tự bù được.

| Rủi ro | Ảnh hưởng | Giảm thiểu |
| --- | --- | --- |
| Không đủ 3 họ nguồn VN độc lập | Phần lớn ô ở mức `medium` hoặc `low` | Ký thỏa thuận với 2–3 vựa gửi giá sáng qua form. Thêm nguồn báo địa phương. Phản hồi cộng đồng là tín hiệu bù |
| Trang nguồn đổi giao diện hoặc chặn bot | Nguồn ngừng có số | Phát hiện drift, test hợp đồng với fixture, cảnh báo sau 2 ngày. Có phương án chạy job fetch từ IP Việt Nam |
| LLM trích sai số hoặc lấy bài của năm cũ | Số sai bị đăng | Code kiểm tra trích đoạn và năm. Eval set. Reviewer. Loại ngoại lai |
| Gán sai họ nguồn | Điểm tin cậy bị thổi phồng | Mỗi nguồn mới phải có ghi chú kiểm tra dòng dữ liệu gốc. Báo cáo hàng tuần phát hiện các nguồn có số giống hệt nhau |
| Cron trễ hoặc bỏ lỡ lượt | Bản tin ra muộn | Job chạy đúng khi đến muộn, theo dõi `job_runs`. Có phương án chuyển công cụ điều phối |
| Chỉ một người vận hành | Ngoại lệ không ai xử lý | Quy tắc: ô `low` vẫn đăng kèm nhãn. Chỉ giữ bản tin khi hơn nửa số ô ở mức `low` |
| Mùa nghỉ vụ diện rộng | Ít dữ liệu, dễ bị hiểu là lỗi | `isInSeason` theo lịch vụ trong config. Giao diện tự co giãn theo số vùng (đã có) |
| Giai đoạn đầu nhiều ô chỉ có 1–2 họ nguồn | Bản tin bị giữ thường xuyên, người đọc thấy nhiều nhãn "chưa đủ nguồn" | Tự công bố lúc 10:00 (mục 13.1). Nhãn nói rõ số nguồn thay vì ẩn số. Ưu tiên ký với vựa trong P1 |

**Câu hỏi mở**

- [ ] Trọng số và ngưỡng của điểm tin cậy ở mục 9.2: chốt sau khi chạy golden test với dữ liệu 12–17/11.
- [ ] Ngân sách LLM tối đa mỗi tháng là bao nhiêu?
- [ ] Ai duyệt khi bản tin bị giữ lại, và phải duyệt trong bao lâu? Quá hạn thì tự đăng kèm nhãn hay tiếp tục giữ?
- [ ] Có vựa nào sẵn sàng gửi bảng giá sáng mỗi ngày không? Đổi lại được gì?
- [ ] Đã có Zalo OA chưa, hay giai đoạn đầu chỉ gửi email?
- [ ] Khi nào đưa Musang King và Black Thorn vào phạm vi?
- [ ] Baseline MAPE hiện tại của engine là bao nhiêu, để đặt mục tiêu ở mục 1 cho đúng?

**Giả định đang áp dụng, cần xác nhận:**

- Cổng P2 tách hai mức và việc ký với vựa nằm trong P2 (mục 18). Không chạy song song workflow cũ.
- Người duyệt là chủ dự án. Quá 10:00 chưa duyệt thì bản tin tự công bố (`auto_released`), trừ khi có dấu hiệu bất thường (mục 13.1).
- Trọng số và ngưỡng ở mục 9.2 giữ như hiện tại cho tới khi chạy golden test với dữ liệu 12–17/11.
