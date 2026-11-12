import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { DEFAULT_COST_PARAMETERS, REGION_META } from "@/db/constants";

export const metadata = {
  title: "Phương Pháp Tính & Minh Bạch Dữ Liệu — Anh 2 Tí Giá Sầu Riêng",
};

export default function MethodologyPage() {
  return (
    <>
      <Header />
      <main className="flex-1 bg-cream">
        <section className="bg-primary text-white pt-28 sm:pt-32 pb-16 px-6 relative overflow-hidden">
          <div className="container mx-auto max-w-5xl relative z-10">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-secondary bg-white/15 px-3 py-1 rounded-full mb-3">
              Nền tảng tính toán công khai
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
              Phương Pháp Định Giá Ngược & Mô Hình Dự Báo Khách Quan
            </h1>
            <p className="text-white/85 text-sm sm:text-base mt-2 max-w-3xl leading-relaxed">
              Mọi công thức quy đổi từ chợ đầu mối Trung Quốc về kho Việt Nam và
              cấu trúc trọng số dự báo 3–5–7 ngày đều được công khai minh bạch
              để cả nhà vườn lẫn đơn vị thu mua kiểm chứng.
            </p>
          </div>
        </section>

        <div className="container mx-auto px-4 sm:px-6 max-w-5xl -mt-8 relative z-20 space-y-8 pb-8">
          {/* 1. Nguyên tắc trung lập */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 border-t-4 border-secondary">
            <h2 className="text-xl sm:text-2xl font-bold text-dark mb-3">
              1. Nguyên Tắc Trung Lập: Chỉ Dự Báo Khung Giá — Không Khuyến Nghị Mua/Bán
            </h2>
            <p className="text-gray-700 text-sm sm:text-base leading-relaxed">
              Hệ thống <strong>không bao giờ đưa ra khuyến nghị cắt bán hay neo giữ vườn</strong>.
              Lý do là mỗi nhà vườn có độ tuổi trái sau xổ nhụy khác nhau, đặc điểm
              thoát nước của đất khác nhau, tỷ lệ hộc loại A/B thực tế và điều kiện
              hợp đồng đặt cọc tại địa phương khác nhau. Hệ thống chỉ đóng vai trò
              cung cấp <strong>thước đo giá trị tham chiếu có cơ sở toán học</strong>{" "}
              và dẫn chứng nguồn tin xuyên biên giới.
            </p>
          </div>

          {/* 2. Công thức Netback & Bảng chi phí 3 vùng */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold text-dark">
              2. Công Thức Định Giá Ngược Chuỗi Cung Ứng (China-to-Farm Netback)
            </h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              Từ giá bán sỉ thực tế tại Chợ đầu mối Giang Nam (Quảng Châu) và Gia
              Hưng (Chiết Giang) cho 1 container lạnh 40RF (~1.000 thùng carton,
              trọng lượng trái tịnh ~17.800 kg, nhiệt độ 13–15°C), mức{" "}
              <strong>Giá Hòa Vốn Hợp Lý Tại Kho VN (P_Fair)</strong> được tính bằng:
            </p>

            <div className="bg-cream/70 rounded-xl p-4 font-mono text-xs sm:text-sm text-dark border border-primary/20 overflow-x-auto">
              P_Fair = [ Giá_Sỉ_TQ × Tỷ_Giá × (1 − Hoa_Hồng_Sạp_4%) − Phí_Cổng_Chợ ]
              ÷ (1 + Hao_Hụt_Ngót_Cân) − (Thuế_VAT_TQ_9% + Cước_Cont_Lạnh + Đóng_Gói_Kiểm_Nghiệm + Biên_Kho)
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-dark text-white text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 rounded-tl-xl">Hạng mục chi phí chuẩn (VNĐ/kg tịnh)</th>
                    {DEFAULT_COST_PARAMETERS.map((c, idx) => (
                      <th
                        key={c.region}
                        className={`py-3 px-4 text-right ${
                          idx === DEFAULT_COST_PARAMETERS.length - 1
                            ? "rounded-tr-xl"
                            : ""
                        }`}
                      >
                        {REGION_META[c.region].shortName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Đóng gói carton, nhân công, pre-cooling & test Cadimi/Vàng O
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        {c.packingAndLabVndPerKg.toLocaleString("vi-VN")} đ
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Cước xe Cont lạnh 40RF nội địa lên Hữu Nghị (Lạng Sơn)
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold text-primary">
                        {c.vnDomesticTruckVndPerKg.toLocaleString("vi-VN")} đ
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Thông quan 2 đầu, bến bãi & xe lạnh Bằng Tường → Quảng Châu
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        {c.borderAndCnTruckVndPerKg.toLocaleString("vi-VN")} đ
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Thuế nhập khẩu (Form E) + Thuế GTGT nông sản TQ
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        0% NK + {(c.cnImportVatRate * 100).toFixed(0)}% VAT CIF
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Hoa hồng sạp bán sỉ & Phí vào chợ Giang Nam
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        {(c.stallCommissionRate * 100).toFixed(0)}% + {c.marketEntryFeeVndPerKg}đ
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Tỷ lệ hao hụt ngót cân tự nhiên & rủi ro dạt cơ sở
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        {(c.shrinkageAndSpoilageRate * 100).toFixed(1)}%
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-medium text-dark">
                      Biên lợi nhuận định mức & dự phòng vốn kho đóng gói
                    </td>
                    {DEFAULT_COST_PARAMETERS.map((c) => (
                      <td key={c.region} className="py-3 px-4 text-right font-semibold">
                        {c.warehouseMarginVndPerKg.toLocaleString("vi-VN")} đ
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Mô hình dự báo 5 lực */}
          <div id="du-bao" className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 space-y-4 scroll-mt-24">
            <h2 className="text-xl sm:text-2xl font-bold text-dark">
              3. Mô Hình Khung Dự Báo 3 – 5 – 7 Ngày (5 Nhóm Biến Số Định Lượng)
            </h2>
            <ul className="space-y-3 text-sm text-gray-700 leading-relaxed list-disc pl-5">
              <li>
                <strong>Truyền dẫn Giá Chợ Trung Quốc (Trọng số cơ sở 45%):</strong>{" "}
                Đo lường độ lệch giữa Giá Kho hiện tại với Giá Hòa Vốn TQ cùng xu
                hướng giá 3 ngày tại Giang Nam / Gia Hưng (độ trễ truyền dẫn 48–72 giờ).
              </li>
              <li>
                <strong>Sản lượng Cung ứng Địa phương — Optional (Trọng số 18% khi có dữ liệu):</strong>{" "}
                Phản ánh tình trạng khan hiếm đầu/cuối vụ (tạo lực đỡ đẩy giá tăng)
                hoặc chín rộ dồn hàng. Khi chưa có báo cáo sản lượng mới từ địa
                phương, hệ thống tự động phân bổ lại trọng số trung tính.
              </li>
              <li>
                <strong>Thông quan Cửa khẩu & Kiểm dịch GACC (Trọng số 15%):</strong>{" "}
                Theo dõi lưu lượng xe qua Hữu Nghị / Tân Thanh và tần suất kiểm
                nghiệm Cadimi (&lt;0,05 mg/kg), Vàng O.
              </li>
              <li>
                <strong>Cạnh tranh Nguồn cung Ngoại (Trọng số 12%):</strong>{" "}
                Theo dõi lịch mùa vụ miền Đông Thái Lan (Chanthaburi T4–T6) và
                miền Nam Thái Lan (Chumphon T7–T10).
              </li>
              <li>
                <strong>Lưới Thời tiết 18 Huyện Trọng điểm (Trọng số 10%):</strong>{" "}
                Tính bình quân gia quyền theo sản lượng của các huyện đang thu
                hoạch thực tế trong vùng; tự động nới rộng biên độ dự báo khi xuất
                hiện mưa lớn hoặc phân hóa thời tiết mạnh giữa các huyện.
              </li>
            </ul>

            <div className="pt-4">
              <Link
                href="/"
                className="inline-block bg-primary hover:bg-primary-hover text-white px-6 py-3 rounded-full text-sm font-bold transition"
              >
                ← Quay lại Bản Tin Dự Báo Hôm Nay
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

