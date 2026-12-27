import "server-only";

import TimingPageClient from "@/domains/timing/ui/list/TimingPageClient";
import { getTodayDateInTimeZone } from "@/shared/lib/dateRange";

export default function TimingPageServer() {
  const today = getTodayDateInTimeZone();

  return <TimingPageClient today={today} />;
}
