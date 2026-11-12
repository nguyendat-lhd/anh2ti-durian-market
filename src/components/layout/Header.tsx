"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon, XMarkIcon } from "@/components/ui/Icons";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/20/solid";

interface NavItem {
  label: string;
  href: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Tổng quan & Dự báo", href: "/#du-bao" },
  { label: "Chuỗi Chi phí TQ – VN", href: "/#netback" },
  { label: "Thời tiết 18 Huyện", href: "/#thoi-tiet" },
  { label: "Nguồn dẫn", href: "/#nguon-dan" },
  { label: "Phương pháp tính", href: "/phuong-phap" },
];

export const Header = ({ solid = false }: { solid?: boolean }) => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const opaque = solid || scrolled;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        opaque ? "bg-white shadow-md py-3" : "bg-primary/95 backdrop-blur-md py-4 border-b border-white/10"
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-12 flex justify-between items-center gap-3">
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <Image
            src="/logo-anh2ti-backgound.webp"
            alt="Anh 2 Tí Logo"
            width={48}
            height={48}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-white shadow-sm bg-cream object-cover"
          />
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span
                className={`font-bold text-xl sm:text-2xl tracking-tight whitespace-nowrap ${
                  opaque ? "text-primary" : "text-white"
                }`}
              >
                Anh 2 Tí<span className="text-secondary">.</span>
              </span>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  opaque
                    ? "bg-cream text-primary border-primary/20"
                    : "bg-white/15 text-secondary border-white/20"
                }`}
              >
                Giá Sầu Riêng
              </span>
            </div>
            <span
              className={`text-[11px] hidden sm:block ${
                opaque ? "text-gray-500" : "text-white/75"
              }`}
            >
              Dữ liệu khách quan Trung Quốc – Việt Nam
            </span>
          </div>
        </Link>

        <nav
          className={`hidden xl:flex gap-6 font-semibold text-sm whitespace-nowrap ${
            opaque ? "text-gray-700" : "text-gray-100"
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/phuong-phap"
                ? pathname === "/phuong-phap"
                : pathname === "/" && item.href === "/#du-bao";
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`py-1 transition-colors ${
                  opaque ? "hover:text-primary" : "hover:text-secondary"
                } ${active ? "border-b-2 border-secondary font-bold" : ""}`}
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
            className="hidden sm:inline-flex items-center gap-1.5 bg-secondary hover:bg-secondary-hover text-dark px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-sm font-bold whitespace-nowrap shadow-lg shadow-secondary/30 transition-transform hover:scale-105"
          >
            <span>Về Anh2Ti.com</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Mở menu điều hướng"
            className={`xl:hidden p-2 rounded-full transition-colors ${
              opaque
                ? "text-gray-800 hover:bg-gray-100"
                : "text-white hover:bg-white/15"
            }`}
          >
            {isMobileMenuOpen ? <XMarkIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="xl:hidden absolute top-full left-0 w-full bg-white shadow-xl border-t border-gray-100 py-4 flex flex-col px-6 font-semibold text-base">
          {NAV_ITEMS.map((item, idx) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center min-h-12 text-gray-800 hover:text-primary ${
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
            className="mt-3 w-full min-h-12 bg-secondary hover:bg-secondary-hover text-dark rounded-full text-sm font-bold shadow-lg shadow-secondary/30 flex items-center justify-center gap-1.5"
          >
            <span>Trang chủ Anh2Ti.com</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>
        </div>
      )}
    </header>
  );
};

