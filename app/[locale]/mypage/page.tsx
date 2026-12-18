import MyPage from "@/domain/mypage/MyPage";

export default async function MyPageRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <MyPage locale={locale} />;
}
