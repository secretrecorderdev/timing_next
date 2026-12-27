import "server-only";

import BoardNicknameSettingsClient from "@/domains/board/ui/nickname/BoardNicknameSettingsClient";

export default async function BoardNicknamePageServer({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <BoardNicknameSettingsClient locale={locale} />;
}
