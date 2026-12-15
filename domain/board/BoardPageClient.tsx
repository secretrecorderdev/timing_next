"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Tabs } from "antd";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import "@/shared/i18n/config";
import { createInstallationUuid, getOrCreateInstallationId } from "@/shared/lib/guestInstallation";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { createPost, getBoards, getPosts, recordView, type Board } from "./api/boardApi";
import { getBoardNickname, getNicknameScope, isNicknameRequired } from "./api/nicknameApi";
import { BoardDetail, detailQuery } from "./BoardDetail";
import { LoadError, Loading, PostForm } from "./BoardForms";
import { PostRows } from "./BoardViews";

let fallbackGuestId: string | undefined;
function getGuestId() {
  try {
    return getOrCreateInstallationId(window.localStorage, createInstallationUuid);
  } catch {
    return fallbackGuestId ??= createInstallationUuid();
  }
}

export default function BoardPageClient({ locale }: { locale: string }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const status = useAuthStore((state) => state.status);
  const version = useAuthStore((state) => state.sessionVersion);
  const nicknameScope = useAuthStore(getNicknameScope);
  // Both local UI state and query data must be isolated when the viewer changes.
  const scope = JSON.stringify([version, status, nicknameScope]);
  const viewer = { scope, nicknameScope, locale, authenticated: status === "authenticated", t };
  return (
    <main className="pb-4" aria-label={t("board.title")}>
      <h1 className="mb-2 text-xl font-semibold sm:text-2xl">{t("board.title")}</h1>
      {status === "checking" || status === "signingOut" ? <Loading t={t} /> : (
        <BoardSession key={scope} {...viewer} />
      )}
    </main>
  );
}

type BoardViewer = { scope: string; nicknameScope: string | null; locale: string; authenticated: boolean; t: TFunction };

function BoardSession(viewer: BoardViewer) {
  const { scope, t } = viewer;
  const [selected, setSelected] = useState<string>();
  const boards = useQuery({ queryKey: ["board", scope, "categories"], queryFn: ({ signal }) => getBoards(signal), gcTime: 0 });
  if (boards.isPending) return <Loading t={t} />;
  if (boards.isError) return <LoadError t={t} error={boards.error} retry={() => void boards.refetch()} />;
  const board = boards.data.find((item) => item.boardCode === selected) ?? boards.data[0];
  if (!board) return <p className="py-4 text-sm text-gray-600">{t("board.noBoards")}</p>;
  return (
    <Tabs aria-label={t("board.categories")} activeKey={board.boardCode} onChange={setSelected} destroyOnHidden
      items={boards.data.map((item) => ({ key: item.boardCode, label: item.boardName, children:
        item.boardCode === board.boardCode ? <BoardCategory key={item.boardCode} board={item} {...viewer} /> : null,
      }))} />
  );
}

function BoardCategory({ board, scope, nicknameScope, locale, authenticated, t }: BoardViewer & { board: Board }) {
  const code = board.boardCode;
  const queryClient = useQueryClient();
  const listKey = ["board", scope, code, "list"];
  const [page, setPage] = useState(0);
  const [postId, setPostId] = useState<number>();
  const [viewCount, setViewCount] = useState<number>();
  const [viewFailed, setViewFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [checkingNickname, setCheckingNickname] = useState(false);
  const [nicknameIssue, setNicknameIssue] = useState<"required" | "checkError">();
  const nicknameCheck = useRef<AbortController | null>(null);
  const opening = useRef<AbortController | null>(null);
  useEffect(() => () => {
    opening.current?.abort();
    nicknameCheck.current?.abort();
  }, []);
  const posts = useQuery({ queryKey: [...listKey, page], queryFn: ({ signal }) => getPosts(code, page, signal), gcTime: 0 });
  const canPin = authenticated && posts.isSuccess && posts.data.canPin === true;
  const canWrite = authenticated && posts.isSuccess && posts.data.canWrite === true;

  async function openComposer() {
    if (!canWrite || !nicknameScope || nicknameCheck.current || getNicknameScope(useAuthStore.getState()) !== nicknameScope) return;
    const controller = new AbortController();
    nicknameCheck.current = controller;
    setCheckingNickname(true);
    setNicknameIssue(undefined);
    const active = () => !controller.signal.aborted && getNicknameScope(useAuthStore.getState()) === nicknameScope;
    try {
      const { nickname } = await getBoardNickname(nicknameScope, controller.signal);
      if (!active()) return;
      if (nickname) setCreating(true);
      else setNicknameIssue("required");
    } catch {
      if (active()) setNicknameIssue("checkError");
    } finally {
      if (nicknameCheck.current === controller) {
        nicknameCheck.current = null;
        if (active()) setCheckingNickname(false);
      }
    }
  }

  const nicknameRequired = () => (
    <Alert className="mt-2" type="warning" title={t("board.nickname.required")}
      description={<Link className="text-blue-700 underline" href={`/${locale}/board/nickname`}>{t("board.nickname.title")}</Link>} />
  );

  function closePost() {
    opening.current?.abort();
    opening.current = null;
    setPostId(undefined);
  }

  async function openPost(id: number) {
    if (opening.current) return;
    nicknameCheck.current?.abort();
    nicknameCheck.current = null;
    setCheckingNickname(false);
    const controller = new AbortController();
    opening.current = controller;
    const session = useAuthStore.getState();
    setViewCount(undefined);
    setViewFailed(false);
    setPostId(id);
    try {
      await queryClient.fetchQuery(detailQuery(scope, code, id));
    } catch {
      return; // The detail query renders its own error and retry. A retry never records a view.
    }
    const current = useAuthStore.getState();
    if (controller.signal.aborted || current.sessionVersion !== session.sessionVersion || current.status !== session.status) return;
    try {
      const view = await recordView(code, id, authenticated ? undefined : getGuestId(), controller.signal);
      if (!controller.signal.aborted) setViewCount(view.viewCount);
      void queryClient.invalidateQueries({ queryKey: listKey });
    } catch {
      if (!controller.signal.aborted) setViewFailed(true);
    }
  }

  if (postId !== undefined) return (
    <>
      {viewFailed && <Alert className="mb-3" type="warning" title={t("board.viewError")} />}
      <BoardDetail code={code} id={postId} scope={scope} authenticated={authenticated} canPin={canPin} viewCount={viewCount}
        onBack={closePost} t={t} />
    </>
  );

  return (
    <section className="space-y-3">
      {board.description && <p className="break-words text-sm text-gray-600">{board.description}</p>}
      {posts.isPending ? <Loading t={t} /> : posts.isError ? (
        <LoadError t={t} error={posts.error} retry={() => void posts.refetch()} />
      ) : (
        <>
          <div className="flex justify-end">
            {canWrite && <Button type="primary" loading={checkingNickname} onClick={() => void openComposer()}>{t("board.newPost")}</Button>}
            {!authenticated && <span className="text-sm text-gray-600">{t("board.signIn")}</span>}
          </div>
          {canWrite && nicknameIssue === "required" && nicknameRequired()}
          {canWrite && nicknameIssue === "checkError" && <Alert type="error" title={t("board.nickname.checkError")} />}
          {posts.data.items.length === 0 ? <p className="py-4 text-sm text-gray-600">{t("board.noPosts")}</p> : (
            <PostRows t={t} items={posts.data.items} openPost={(id) => void openPost(id)} />
          )}
          {(page > 0 || posts.data.hasNext) && <div className="flex flex-wrap items-center justify-center gap-2">
            <Button disabled={page === 0} onClick={() => setPage(page - 1)}>{t("board.previous")}</Button>
            <span role="status">{t("board.page", { page: page + 1 })}</span>
            <Button disabled={!posts.data.hasNext} onClick={() => setPage(page + 1)}>{t("board.next")}</Button>
          </div>}
          {creating && canWrite && <PostForm t={t} canPin={canPin}
            renderSaveError={(error) => isNicknameRequired(error) ? nicknameRequired() : undefined}
            onClose={() => setCreating(false)} onSave={async (draft) => {
              await createPost(code, draft);
              setPage(0);
              await queryClient.invalidateQueries({ queryKey: listKey });
            }} />}
        </>
      )}
    </section>
  );
}
