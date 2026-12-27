"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { getRecentPublicPostCount } from "@/domains/board/api/boardApi";
import { getBoardVisit, getServerBoardVisit, recordBoardVisit, subscribeToBoardVisits } from "@/domains/board/utils/boardVisit";
import { textColorMap } from "@/shared/ui/colors";

const navItems = [
  { label: "실시간 신호", href: "/timing" },
  { label: "보유 주식", href: "/hold" },
  { label: "개별 주식", href: "/item" },
  { label: "게시판", href: "/board" },
];

export default function NavBarClient() {
  const pathname = usePathname() ?? "/ko/timing";
  const localeMatch = pathname.match(/^\/(ko|en)(?=\/|$)/);
  const localePrefix = localeMatch?.[0] ?? "";
  const pathWithoutLocale = pathname.slice(localePrefix.length) || "/";
  const onBoard = pathWithoutLocale === "/board" || pathWithoutLocale.startsWith("/board/");
  const lastVisit = useSyncExternalStore(subscribeToBoardVisits, getBoardVisit, getServerBoardVisit);
  useEffect(() => {
    if (onBoard) recordBoardVisit();
  }, [onBoard]);
  const { data: recentPostCount = 0 } = useQuery({
    queryKey: ["recent-public-post-count", lastVisit],
    queryFn: ({ signal }) => getRecentPublicPostCount(lastVisit ?? null, signal),
    enabled: !onBoard && lastVisit !== undefined,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });

  return (
    <nav aria-label="서비스 메뉴" className="mb-4 mt-2 border-b border-gray-200 sm:mt-4">
      <div className="grid grid-cols-4 sm:flex sm:gap-12">
        {navItems.map(({ label, href }) => {
          const active = pathWithoutLocale === href || pathWithoutLocale.startsWith(`${href}/`);
          const showDot = href === "/board" && !onBoard && lastVisit !== undefined && recentPostCount > 0;
          return (
            <Link
              key={href}
              href={`${localePrefix}${href}`}
              aria-current={active ? "page" : undefined}
              aria-label={showDot ? `${label}, 최근 24시간 새 글 있음` : undefined}
              className={`flex min-h-11 min-w-0 items-center justify-center whitespace-nowrap border-b-2 px-1 text-sm font-medium sm:px-2 sm:text-xl ${
                active
                  ? "border-primary text-primary"
                  : `border-transparent ${textColorMap.muted.default} ${textColorMap.muted.hover}`
              }`}
            >
              {showDot ? <span className="relative">
                {label}
                <span aria-hidden="true" className="pointer-events-none absolute -right-2 top-0 size-[6px] rounded-full bg-[#F97316]" />
              </span> : label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
