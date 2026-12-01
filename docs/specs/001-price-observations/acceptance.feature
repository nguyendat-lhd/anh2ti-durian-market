# language: vi
# Spec 001 — Bảng price_observations và xoá dữ liệu cũ để làm lại từ đầu
# Khớp spec.md đã duyệt 30/11/2026 (AC1–AC17). Mỗi Kịch bản có tag @ACn;
# step definitions: src/db/price-observations.feature.test.ts (@amiceli/vitest-cucumber).

Tính năng: Lưu từng con số giá kèm câu gốc và dọn dữ liệu bản tin cũ
  Để truy được mỗi con số ở đâu ra và để DB chỉ chứa số đi qua quy trình mới
  Là người vận hành
  Tôi muốn mỗi con số giá là một dòng có câu gốc và link, và dữ liệu cũ chưa kiểm được xoá

  # ---------- Bảng và schema ----------

  @AC1
  Kịch bản: Tạo bảng trên DB trống
    Cho một DB SQLite trống
    Khi chạy createTables
    Thì bảng "price_observations" có đúng 17 cột theo mục 5 của spec
    Và có index "idx_observations_date" không unique
    Và có index "uq_observations_cell" unique

  @AC1b
  Kịch bản: Chạy createTables lần hai không mất dữ liệu
    Cho một DB đã có bảng "price_observations" với 3 observation
    Khi chạy createTables
    Thì bảng "price_observations" có 3 dòng

  @AC2
  Kịch bản: Thêm bảng mới không đụng 9 bảng cũ
    Cho một DB chỉ có 9 bảng cũ, đã có dữ liệu bản tin
    Khi chạy createTables
    Thì 9 bảng cũ giữ nguyên cột và số dòng
    Và có thêm bảng "price_observations"

  # ---------- Kiểm hợp lệ (hàm thuần) ----------

  @AC3
  Kịch bản: Observation hợp lệ được chấp nhận
    Cho observation mẫu: ngày "2026-12-01", nguồn "thuongtruong", vùng "tay_nguyen", tỉnh "Đắk Lắk", giống "monthong", loại "A", cơ sở giá "warehouse", giá 86000 – 86000, câu gốc "Đắk Lắk: Thái A 86.000 đồng/kg", cách lấy "agent"
    Khi kiểm bằng PriceObservationInputSchema
    Thì kết quả hợp lệ

  @AC4
  Khung kịch bản: Observation sai bị từ chối
    Cho observation mẫu hợp lệ
    Và đổi trường "<trường>" thành <giá trị>
    Khi kiểm bằng PriceObservationInputSchema
    Thì kết quả bị từ chối

    Dữ liệu:
      | trường      | giá trị               |
      | quoteText   | ""                    |
      | quoteText   | "   "                 |
      | sourceUrl   | ""                    |
      | sourceUrl   | "ftp://a.vn/x"        |
      | sourceUrl   | "thuongtruong.com.vn" |
      | priceMinVnd | 0                     |
      | priceMinVnd | -1000                 |
      | priceMinVnd | 86000.5               |
      | priceMaxVnd | 80000                 |
      | region      | "china_hub"           |
      | variety     | "musang_king"         |
      | grade       | "C"                   |
      | priceBasis  | "retail"              |
      | priceBasis  | undefined             |
      | method      | "backfill"            |
      | reportDate  | "01/12/2026"          |

  @AC5
  Khung kịch bản: Giá phải có mặt trong câu gốc
    Cho observation có câu gốc "Thái A 95.000 – 98.000 đ/kg" và giá <min> – <max>
    Khi gọi assertPriceInQuote
    Thì kết quả là "<kết quả>"

    Dữ liệu:
      | min   | max   | kết quả                           |
      | 95000 | 98000 | ok                                |
      | 95000 | 99000 | giá 99.000 không có trong câu gốc |
      | 94000 | 98000 | giá 94.000 không có trong câu gốc |
      | 5000  | 98000 | giá 5.000 không có trong câu gốc  |
      | 95000 | 8000  | giá 8.000 không có trong câu gốc  |

  # ---------- Họ nguồn ----------

  @AC6
  Khung kịch bản: Gán họ nguồn theo config/policy.yaml
    Cho policy đọc từ "config/policy.yaml"
    Khi tra họ nguồn của "<nguồn>"
    Thì họ nguồn là "<họ>"

    Dữ liệu:
      | nguồn              | họ                 |
      | thuongtruong       | banggianongsan     |
      | giasaurieng_biz    | banggianongsan     |
      | banggianongsan     | banggianongsan     |
      | doanhnghiephoinhap | doanhnghiephoinhap |
      | nongnghiep_vn      | nongnghiep_vn      |

  @AC7
  Kịch bản: Nguồn chưa khai báo thì không ghi được
    Cho một DB đã có bảng "price_observations"
    Khi ghi 2 observation, trong đó 1 có nguồn "vietnambiz"
    Thì ném lỗi "nguồn chưa khai báo: vietnambiz"
    Và bảng "price_observations" có 0 dòng

  @AC8
  Kịch bản: Một nguồn nằm trong hai họ là lỗi cấu hình
    Cho file policy có họ "a" gồm "x, y" và họ "b" gồm "y"
    Khi đọc policy
    Thì ném lỗi có chữ "y"

  # ---------- Ghi và đọc ----------

  @AC9
  Kịch bản: Ghi rồi đọc theo ngày
    Cho một DB đã có bảng "price_observations"
    Khi ghi 3 observation hợp lệ của ngày "2026-12-01"
    Thì insertObservations trả về 3
    Và getObservationsByDate "2026-12-01" trả về 3 dòng có status "pending" và không có lý do loại
    Và dòng nguồn "thuongtruong" có họ nguồn "banggianongsan"

  @AC10
  Kịch bản: Trùng khoá trong cùng một lần ghi thì không ghi gì
    Cho một DB đã có bảng "price_observations"
    Khi ghi 3 observation trong đó 2 dòng trùng khoá
    Thì ném lỗi
    Và bảng "price_observations" có 0 dòng

  @AC10b
  Kịch bản: Trùng với dòng đã có thì cả lần ghi bị huỷ
    Cho một DB đã có bảng "price_observations" với 1 observation
    Khi ghi 2 observation trong đó 1 dòng trùng với dòng đã có
    Thì ném lỗi
    Và bảng "price_observations" có 1 dòng

  @AC10c
  Kịch bản: Hai dòng cùng ô và cùng không có tỉnh là trùng
    Cho một DB đã có bảng "price_observations"
    Khi ghi 2 observation giống nhau, cùng không có tỉnh
    Thì ném lỗi
    Và bảng "price_observations" có 0 dòng

  @AC10d
  Kịch bản: Không có tỉnh và tỉnh "Lâm Đồng" là hai dòng khác nhau
    Cho một DB đã có bảng "price_observations"
    Khi ghi 2 observation cùng ô, một không có tỉnh và một tỉnh "Lâm Đồng"
    Thì bảng "price_observations" có 2 dòng

  @AC11
  Kịch bản: Chỉ được đổi trạng thái, không sửa số
    Cho một DB đã có bảng "price_observations" với 1 observation
    Khi đổi trạng thái thành "rejected" với lý do "lệch 18% so với hôm qua"
    Thì status là "rejected" và lý do loại là "lệch 18% so với hôm qua"
    Và mọi cột còn lại giữ nguyên

  @AC11b
  Kịch bản: Đổi sang used thì xoá lý do loại
    Cho một DB đã có bảng "price_observations" với 1 observation
    Khi đổi trạng thái thành "rejected" với lý do "lệch 13% so với trung vị"
    Và đổi trạng thái thành "used"
    Thì status là "used" và không có lý do loại
    Và mọi cột còn lại giữ nguyên

  @AC11c
  Khung kịch bản: Loại mà không có lý do thì báo lỗi
    Cho một DB đã có bảng "price_observations" với 1 observation
    Khi đổi trạng thái thành "rejected" với lý do <lý do>
    Thì ném lỗi
    Và status vẫn là "pending"

    Dữ liệu:
      | lý do     |
      | ""        |
      | "   "     |
      | undefined |

  @AC11d
  Kịch bản: Module không có hàm sửa giá hay câu gốc
    Khi liệt kê các hàm export của "src/db/observations.ts"
    Thì chỉ có "getObservationsByDate, insertObservations, resetObservationStatuses, setObservationStatus"

  @AC12
  Kịch bản: Đưa trạng thái cả ngày về pending khi chạy lại
    Cho một DB có 5 observation ngày "2026-12-01" và 1 observation ngày "2026-12-02"
    Và 1 dòng ngày "2026-12-01" là "used", 1 dòng là "rejected", dòng ngày "2026-12-02" là "used"
    Khi gọi resetObservationStatuses "2026-12-01"
    Thì trả về 5
    Và cả 5 dòng ngày "2026-12-01" có status "pending", không có lý do loại, các cột khác không đổi
    Và dòng ngày "2026-12-02" vẫn là "used"

  # ---------- Xoá dữ liệu cũ ----------

  @AC13
  Kịch bản: Xoá 7 bảng bản tin, giữ bảng danh mục
    Cho một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters
    Khi chạy resetReports có xác nhận
    Thì 7 bảng "daily_reports, china_market_prices, regional_prices_vn, local_supply_outlooks, district_weather_daily, price_forecasts, citations" có 0 dòng
    Và growing_districts và cost_parameters giữ nguyên nội dung
    Và price_observations không bị xoá

  @AC14
  Kịch bản: Không xác nhận thì chỉ báo số dòng
    Cho một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters
    Khi chạy lệnh "db:reset-reports" không có "--confirm"
    Thì lệnh thoát mã 1
    Và output có dòng "daily_reports: 2 dòng"
    Và bảng "daily_reports" vẫn có 2 dòng
    Và 4 file staging bản tin vẫn còn

  @AC15
  Kịch bản: Xoá file staging bản tin, không đụng dữ liệu riêng tư
    Cho một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters
    Khi chạy resetReports có xác nhận
    Thì thư mục staging chỉ còn ".gitkeep, notes.md"
    Và "private/keep.json" và "community-private.sqlite" vẫn còn

  @AC15b
  Kịch bản: Chạy lại khi DB đã rỗng
    Cho một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters
    Khi chạy resetReports có xác nhận
    Và chạy resetReports có xác nhận
    Thì lần chạy sau báo 0 dòng ở mọi bảng và 0 file staging

  @AC15c
  Kịch bản: Xoá xong thì nén file DB (VACUUM)
    Cho một DB có dữ liệu ở 7 bảng bản tin, 2 dòng growing_districts và 1 dòng cost_parameters
    Và thêm 2000 dòng citations
    Khi chạy resetReports có xác nhận
    Thì file DB nhỏ hơn trước khi xoá
    Và DB không còn trang trống (freelist_count = 0)

  @AC16
  Kịch bản: Trang chủ và lịch sử không lỗi khi DB rỗng
    Cho một DB đã có bảng "price_observations"
    Khi gọi các truy vấn của trang "/" và "/lich-su"
    Thì getLatestMarketDashboardData trả null
    Và getMarketHistoryData trả null
    Và getAllReportDates trả danh sách rỗng

  @AC17
  Kịch bản: intel:verify báo DB rỗng
    Cho một DB đã có bảng "price_observations"
    Khi chạy lệnh "intel:verify"
    Thì lệnh thoát mã 1
    Và output có dòng "Chưa có bản tin nào"

  @AC17b
  Kịch bản: intel:verify báo số observation của ngày mới nhất
    Cho một DB có bản tin ngày "2026-12-01" và 3 observation ngày đó
    Khi chạy lệnh "intel:verify"
    Thì lệnh thoát mã 0
    Và output có dòng "Quan sát giá (price_observations): 3 dòng"
