"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon, XMarkIcon } from "@/components/ui/Icons";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/20/solid";
import { trackGaEvent } from "@/lib/analytics";

interface NavItem {
  label: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Giá hôm nay", href: "/#bang-gia" },
  { label: "Giá chi tiết", href: "/#chi-tiet-gia" },
  { label: "Giá nhà vườn", href: "/#gia-vuon-tham-khao" },
  { label: "Dự báo 3–7N", href: "/#du-bao" },
  { label: "Thời tiết", href: "/#thoi-tiet" },
  { label: "Nhận tin", href: "/#nhan-tin" },
  { label: "Lịch sử", href: "/lich-su" },
];

const MOBILE_QUICK_JUMPS: {
  label: string;
  href: string;
  highlight?: boolean;
}[] = [
  { label: "Giá vựa hôm nay", href: "/#bang-gia" },
  {
    label: "🌾 Giá vườn (8/2)",
    href: "/#gia-vuon-tham-khao",
    highlight: true,
  },
  { label: "Giá chi tiết", href: "/#chi-tiet-gia" },
  { label: "Dự báo 3–7N", href: "/#du-bao" },
  { label: "Nhận tin Zalo", href: "/#nhan-tin" },
  { label: "Lịch sử giá", href: "/lich-su" },
];

export const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 w-full z-50 bg-white/95 backdrop-blur-md shadow-xs border-b border-gray-100">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 h-16 flex justify-between items-center gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <Image
            src="/logo-anh2ti-backgound.webp"
            alt="Anh 2 Tí Logo"
            width={44}
            height={44}
            className="w-10 h-10 rounded-full border border-primary/20 bg-cream object-cover"
          />
          <div className="flex items-center gap-2">
            <span className="font-bold text-xl tracking-tight whitespace-nowrap text-primary">
              Anh 2 Tí<span className="text-secondary">.</span>
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cream text-primary border border-primary/20 whitespace-nowrap">
              Giá Sầu Riêng
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 font-semibold text-[13px] xl:text-sm text-gray-700 whitespace-nowrap">
          {NAV_ITEMS.map((item) => {
            const isHistoryLink = item.href === "/lich-su";
            const isActive =
              isHistoryLink && pathname?.startsWith("/lich-su");
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`py-1 transition-colors ${
                  isActive
                    ? "text-primary font-extrabold border-b-2 border-primary"
                    : "hover:text-primary"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://anh2ti.com"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackGaEvent("click_anh2ti_main", { location: "header_desktop" })}
            className="hidden sm:inline-flex items-center gap-1.5 bg-secondary hover:bg-secondary-hover text-dark px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap shadow-sm transition-colors"
          >
            <span>Về Anh2Ti.com</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Mở menu điều hướng"
            className="lg:hidden p-2 rounded-full text-gray-800 hover:bg-gray-100 transition-colors"
          >
            {isMobileMenuOpen ? <XMarkIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {/* Thanh điều hướng nhanh 2 hàng cao thoáng trên điện thoại để bấm dễ dàng, không bị khuất ngang */}
      <div className="lg:hidden border-t border-gray-100 bg-white/95 px-3 py-2">
        <div className="grid grid-cols-3 gap-1.5">
          {MOBILE_QUICK_JUMPS.map((item) => {
            const isHistory = item.href === "/lich-su";
            const isActive = isHistory && pathname?.startsWith("/lich-su");
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`min-h-10 px-2 py-2 rounded-xl text-xs font-bold text-center leading-tight flex items-center justify-center transition-colors border active:scale-[0.98] ${
                  item.highlight
                    ? "bg-cream text-primary border-primary/35 shadow-2xs"
                    : isActive
                      ? "bg-primary text-white border-primary"
                      : "bg-gray-50 text-gray-800 border-gray-200 hover:text-primary hover:border-primary/30"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white shadow-xl border-t border-gray-100 py-3 flex flex-col px-6 font-semibold text-base">
          {NAV_ITEMS.map((item, idx) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center min-h-11 text-gray-800 hover:text-primary ${
                idx < NAV_ITEMS.length - 1 ? "border-b border-gray-100" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
          <a
            href="https://anh2ti.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 mb-1 w-full min-h-11 bg-secondary hover:bg-secondary-hover text-dark rounded-full text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <span>Trang chủ Anh2Ti.com</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>
        </div>
      )}
    </header>
  );
};
