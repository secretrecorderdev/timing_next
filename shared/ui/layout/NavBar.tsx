"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { textColorMap } from "@/shared/ui/colors";

const navItems = [
  { label: "실시간 신호", href: "/timing" },
  { label: "보유 주식", href: "/hold" },
  { label: "개별 주식", href: "/item" },
  { label: "게시판", href: "/board" },
];

export default function Navbar() {
  const pathname = usePathname() ?? "/ko/timing";
  const localeMatch = pathname.match(/^\/(ko|en)(?=\/|$)/);
  const localePrefix = localeMatch?.[0] ?? "";
  const pathWithoutLocale = pathname.slice(localePrefix.length) || "/";

  return (
    <nav aria-label="서비스 메뉴" className="mb-4 mt-2 border-b border-gray-200 sm:mt-4">
      <div className="grid grid-cols-4 sm:flex sm:gap-12">
        {navItems.map(({ label, href }) => {
          const active = pathWithoutLocale === href || pathWithoutLocale.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={`${localePrefix}${href}`}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 min-w-0 items-center justify-center whitespace-nowrap border-b-2 px-1 text-sm font-medium sm:px-2 sm:text-xl ${
                active
                  ? "border-primary text-primary"
                  : `border-transparent ${textColorMap.muted.default} ${textColorMap.muted.hover}`
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
