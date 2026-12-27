import "server-only";

import MyPageClient from "@/domains/mypage/ui/profile/MyPageClient";

export default async function MyPageServer({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <MyPageClient locale={locale} />;
}
