"use client";

import type { BoardCode } from "./boardRoutes";
import { Alert, Button, Card } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import type { Board, PostPage, PublicBoardRead } from "./dto/boardDto";
import { LoadError, Loading, NicknameRequired } from "./BoardForms";
import { PostRows } from "./BoardParityViews";
import { boardPath } from "./boardRoutes";
import { useBoardList } from "./hooks/useBoardList";
import { useBoardViewer, type BoardViewer } from "./hooks/useBoardViewer";

type Props = { locale: string; code: BoardCode; board?: Board; initial: PublicBoardRead<PostPage> };
export default function BoardList(props: Props) {
  const viewer = useBoardViewer();
  return <BoardCategory key={`${props.code}:${viewer.scope}`} {...props} viewer={viewer} />;
}

export function BoardCategory({ code, locale, board, initial, viewer }: Props & { viewer: BoardViewer }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const router = useRouter();
  const { posts, pending, pages, items, error, sentinel, fetchNextPage, isFetching, isFetchNextPageError, hasNextPage,
    canWrite, offerGuestWrite, checking, issue, signInOpen, setSignInOpen, openComposer } =
    useBoardList(code, initial, viewer, () => router.push(boardPath(locale, code, "write")));
  return <main className="flex min-h-[480px] flex-col gap-4 py-4 sm:gap-5 sm:py-6">
    <Card classNames={{ body: "!p-5 sm:!p-6" }}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{board?.boardName ?? t("board.title")}</h1>
          {board?.description && <p className="mt-1 text-sm text-(--ant-color-text-secondary) [overflow-wrap:anywhere]">{board.description}</p>}
        </div>
        {(canWrite || offerGuestWrite) && <Button type="primary" icon={<PlusOutlined />} loading={checking} onClick={() => void openComposer()}>{t("board.newPost")}</Button>}
      </div>
      {canWrite && issue === "required" && <NicknameRequired locale={locale} t={t} />}
      {canWrite && issue === "checkError" && <Alert className="mt-3" type="error" title={t("board.nickname.checkError")} />}
    </Card>
    {offerGuestWrite && signInOpen && <CommonModal open title={t("board.writeSignIn")}
      confirmText={t("board.moveToLogin")} cancelText={t("board.cancel")}
      onConfirm={() => { setSignInOpen(false); router.push(`/${locale}/login`); }} onCancel={() => setSignInOpen(false)}>{null}</CommonModal>}
    {pages.length > 0 && <PostRows t={t} items={items} locale={locale} code={code} boardName={board?.boardName ?? code} />}
    {((posts.isError && !isFetchNextPageError) || (!pages.length && error)) && <LoadError t={t} error={error} retry={() => void posts.refetch()} />}
    {!pages.length && !error && <Loading t={t} />}
    {hasNextPage && <div className="flex justify-center" ref={sentinel}>
      <Button loading={posts.isFetchingNextPage} disabled={pending || isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>
        {t(isFetchNextPageError ? "board.retry" : "board.loadMore")}
      </Button>
    </div>}
  </main>;
}
