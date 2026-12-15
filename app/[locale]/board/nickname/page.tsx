import BoardNicknameSettings from "@/domain/board/BoardNicknameSettings";

export default async function BoardNicknamePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <BoardNicknameSettings locale={locale} />;
}
