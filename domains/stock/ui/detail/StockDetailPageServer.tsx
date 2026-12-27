import "server-only";

import DetailPageClient from "@/domains/stock/ui/detail/DetailPageClient";
import { getTodayDateInTimeZone } from "@/shared/lib/dateRange";

export default async function StockDetailPageServer({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { code } = await params;
  const today = getTodayDateInTimeZone();

  return <DetailPageClient code={code} today={today} />;
}
