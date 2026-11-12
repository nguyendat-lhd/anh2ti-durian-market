import Image from "next/image";
import Link from "next/link";
import {
  FacebookIcon,
  TikTokIcon,
  InstagramIcon,
} from "@/components/ui/Icons";

export const Footer = () => {
  return (
    <footer className="bg-dark text-white pt-16 pb-10 border-t-4 border-primary">
      <div className="container mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-10">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-3 mb-5">
              <Image
                src="/logo-anh2ti-backgound.webp"
                alt="Anh 2 Tí Logo"
                width={48}
                height={48}
                className="w-12 h-12 rounded-full border border-gray-600 bg-cream object-cover"
              />
              <div>
                <span className="font-bold text-2xl text-white">
                  Anh 2 Tí<span className="text-secondary">.</span>
                </span>
                <p className="text-xs text-secondary font-semibold uppercase tracking-wider">
                  Bảng Giá & Dự Báo Thị Trường Sầu Riêng
                </p>
              </div>
            </div>
            <p className="text-gray-400 max-w-md mb-6 text-sm leading-relaxed">
              Tổng hợp mặt bằng giá sầu riêng hàng ngày tại 3 khu vực Miền Tây,
              Miền Đông, Tây Nguyên cùng thông tin thị trường tiêu thụ và thời
              tiết vùng trồng trọng điểm.
            </p>
            <div className="flex gap-4">
              <a
                href="https://www.facebook.com/laugasau"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook Anh 2 Tí"
                className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-primary transition-colors"
              >
                <FacebookIcon />
              </a>
              <a
                href="https://www.tiktok.com/@laugasaurienganh2ti"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok Anh 2 Tí"
                className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-primary transition-colors"
              >
                <TikTokIcon />
              </a>
              <span
                aria-label="Instagram Anh 2 Tí"
                className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center hover:bg-primary transition-colors"
              >
                <InstagramIcon />
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-lg mb-5 text-white">Liên Hệ</h4>
            <ul className="space-y-3 text-gray-400 text-sm">
              <li>📍 Ấp Lợi Hoà, Thanh Mỹ, Đồng Tháp, Việt Nam</li>
              <li>📞 Hotline: 1900 6688</li>
              <li>✉️ cskh@anh2ti.vn</li>
              <li>
                🌐 Website chính:{" "}
                <a
                  href="https://anh2ti.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-secondary hover:underline font-semibold"
                >
                  anh2ti.com
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-lg mb-5 text-white">Chuyên Mục</h4>
            <ul className="space-y-3 text-gray-400 text-sm flex flex-col">
              <Link
                href="/#bang-gia"
                className="hover:text-secondary transition-colors"
              >
                Giá sầu riêng chính hôm nay
              </Link>
              <Link
                href="/#chi-tiet-gia"
                className="hover:text-secondary transition-colors"
              >
                Bảng giá chi tiết các loại
              </Link>
              <Link
                href="/#gia-vuon-tham-khao"
                className="hover:text-secondary transition-colors"
              >
                Khung giá tham khảo nhà vườn
              </Link>
              <Link
                href="/#du-bao"
                className="hover:text-secondary transition-colors"
              >
                Khung dự báo 3 – 5 – 7 ngày
              </Link>
              <Link
                href="/#thoi-tiet"
                className="hover:text-secondary transition-colors"
              >
                Thời tiết 18 huyện vùng trồng
              </Link>
              <Link
                href="/#nguon-tin"
                className="hover:text-secondary transition-colors"
              >
                Nguồn thông tin tham chiếu
              </Link>
              <Link
                href="/#gop-y"
                className="hover:text-secondary transition-colors"
              >
                Đánh giá độ sát bản tin
              </Link>
              <Link
                href="/#nhan-tin"
                className="hover:text-secondary transition-colors font-semibold text-white"
              >
                Nhận giá sáng qua Zalo / Email
              </Link>
              <Link
                href="/lich-su"
                className="hover:text-secondary transition-colors font-semibold text-secondary/95"
              >
                Lịch sử & Đối chiếu dự báo
              </Link>
            </ul>
          </div>
        </div>

        <div className="rounded-xl bg-white/5 border border-white/10 p-4 mb-8 text-xs text-gray-300 leading-relaxed">
          <strong className="text-secondary uppercase tracking-wider mr-1.5">
            Lưu ý thông tin:
          </strong>
          Số liệu trên trang được tổng hợp và tính toán định kỳ mỗi ngày nhằm
          cung cấp góc nhìn tham khảo khách quan về thị trường; không phải
          khuyến nghị mua hay bán.
        </div>

        <div className="border-t border-gray-800 pt-6 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
          <p>© 2026 Anh 2 Tí. All rights reserved.</p>
          <div className="flex gap-4 mt-3 md:mt-0">
            <span>Cập nhật 1 lần/ngày • Hệ sinh thái Anh 2 Tí</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
