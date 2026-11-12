"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDaysIcon, ClockIcon } from "@heroicons/react/20/solid";

interface DateSwitcherSelectProps {
  currentDate: string;
  latestDate: string;
  availableDates: string[];
  isArchiveView?: boolean;
}

function formatDateVi(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function DateSwitcherSelect({
  currentDate,
  latestDate,
  availableDates,
  isArchiveView = false,
}: DateSwitcherSelectProps) {
  const router = useRouter();

  const handleChange = (nextDate: string) => {
    if (nextDate === latestDate && !isArchiveView) return;
    if (nextDate === latestDate) {
      router.push("/");
    } else {
      router.push(`/lich-su/${nextDate}`);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex items-center gap-1.5 bg-dark/45 hover:bg-dark/60 border border-white/20 rounded-full px-3 py-1.5 text-xs font-semibold text-white transition-colors">
        <CalendarDaysIcon className="w-3.5 h-3.5 text-secondary shrink-0" />
        <span className="text-white/75">Ngày:</span>
        <select
          aria-label="Chọn ngày xem bản tin"
          value={currentDate}
          onChange={(e) => handleChange(e.target.value)}
          className="bg-transparent text-white font-bold focus:outline-none cursor-pointer pr-1"
        >
          {availableDates.map((d) => (
            <option key={d} value={d} className="text-dark bg-white font-semibold">
              {formatDateVi(d)} {d === latestDate ? "(Mới nhất)" : ""}
            </option>
          ))}
        </select>
      </label>

      <Link
        href="/lich-su"
        className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 rounded-full px-3 py-1.5 text-xs font-bold text-secondary transition-colors whitespace-nowrap"
      >
        <ClockIcon className="w-3.5 h-3.5 shrink-0" />
        <span>Lịch sử & Đối chiếu dự báo</span>
      </Link>
    </div>
  );
}

