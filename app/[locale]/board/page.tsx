import BoardPageClient from "@/domain/board/BoardPageClient";

export default async function BoardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <BoardPageClient locale={locale} />;
}
