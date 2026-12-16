"use client";

import type { BoardCode } from "./boardRoutes";
import { Alert, Button, Card, Checkbox, Input } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import CommonModal from "@/shared/ui/components/common/CommonModal";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { createPost, getPost, getPosts, updatePost, type PostDetail } from "./api/boardApi";
import { getBoardNickname, getNicknameScope, isNicknameRequired } from "./api/nicknameApi";
import { LoadError, Loading, NicknameRequired } from "./BoardForms";
import { BoardRichEditor } from "./BoardRichEditor";
import { boardPreview, sanitizeBoardHtml, toBoardHtml } from "./boardContent";
import { boardPath } from "./boardRoutes";
import { useBoardViewer } from "./boardViewer";
import { useDiscardBoardDraft } from "./useDiscardBoardDraft";

type Props = { locale: string; code: BoardCode; id?: number; boardName?: string };
export default function BoardPostEditor(props: Props) {
  const viewer = useBoardViewer();
  return <EditorAccess key={`${props.code}:${props.id}:${viewer.scope}`} {...props} viewer={viewer} />;
}

function EditorAccess({ locale, code, id, boardName, viewer }: Props & { viewer: ReturnType<typeof useBoardViewer> }) {
  const { t } = useTranslation(undefined, { lng: locale });
  const { authenticated, pending, queryScope, nicknameScope } = viewer;
  const fallback = id === undefined ? boardPath(locale, code) : boardPath(locale, code, "detail", id);
  const policy = useQuery({ queryKey: ["board", queryScope, code, "editor-policy"], queryFn: ({ signal }) => getPosts(code, 0, signal), enabled: authenticated, gcTime: 0, retry: false });
  const post = useQuery({ queryKey: ["board", queryScope, code, "edit", id], queryFn: ({ signal }) => getPost(code, id!, signal), enabled: authenticated && id !== undefined, gcTime: 0, retry: false });
  const nickname = useQuery({ queryKey: ["board", queryScope, code, "editor-nickname"], queryFn: ({ signal }) => getBoardNickname(nicknameScope!, signal),
    enabled: !!nicknameScope && id === undefined && policy.data?.canWrite === true, gcTime: 0, retry: false });
  const wrap = (child: React.ReactNode) => <main className="mx-auto w-full max-w-4xl space-y-3 py-4 sm:py-6">
    <h1 className="text-2xl font-bold">{t(id === undefined ? "board.newPost" : "board.editPost")}</h1>{child}
    <Link className="text-primary underline" href={fallback}>{t("board.back")}</Link>
  </main>;
  if (pending) return wrap(<Loading t={t} />);
  if (!authenticated) return wrap(<Alert type="info" title={t("board.signIn")} action={<Link href={`/${locale}/login`}>{t("board.login")}</Link>} />);
  if (policy.isError) return wrap(<LoadError t={t} error={policy.error} retry={() => void policy.refetch()} />);
  if (id !== undefined && post.isError) return wrap(<LoadError t={t} error={post.error} retry={() => void post.refetch()} />);
  if (policy.isPending || (id !== undefined && post.isPending)) return wrap(<Loading t={t} />);
  if (id !== undefined ? !post.data?.canEdit : !policy.data?.canWrite) return wrap(<Alert type="warning" title={t("board.accessError")} />);
  if (id === undefined) {
    if (!nicknameScope) return wrap(<Alert type="warning" title={t("board.accessError")} />);
    if (nickname.isError) return wrap(<LoadError t={t} error={nickname.error} retry={() => void nickname.refetch()} />);
    if (nickname.isPending) return wrap(<Loading t={t} />);
    if (!nickname.data?.nickname) return wrap(<NicknameRequired locale={locale} t={t} />);
  }
  return <PostEditor {...{ locale, code, id, boardName, t, fallback, nicknameScope }} post={post.data} canPin={policy.data?.canPin === true} />;
}

function PostEditor({ locale, code, id, boardName, post, canPin, fallback, nicknameScope, t }: Props & {
  post?: PostDetail; canPin: boolean; fallback: string; nicknameScope: string | null; t: TFunction;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(post?.title ?? "");
  const [secret, setSecret] = useState(post?.secret ?? false);
  const secretDescriptionId = useId();
  const [notice, setNotice] = useState(post?.notice ?? false);
  const [initial] = useState(() => toBoardHtml(post?.content ?? "", post?.contentFormat, "post"));
  const [draft, setDraft] = useState({ html: initial, valid: false });
  const [baseline, setBaseline] = useState<string>();
  const [failure, setFailure] = useState<"save" | "nickname">();
  const [busy, setBusy] = useState(false);
  const flight = useRef(false);
  const dirty = title !== (post?.title ?? "") || secret !== (post?.secret ?? false) || notice !== (post?.notice ?? false) || (baseline !== undefined && draft.html !== baseline);
  const guard = useDiscardBoardDraft(dirty, busy, fallback);
  const label = t(id === undefined ? "board.newPost" : "board.editPost");
  async function save() {
    if (flight.current || !title.trim() || !draft.valid || getNicknameScope(useAuthStore.getState()) !== nicknameScope) return;
    const content = sanitizeBoardHtml(draft.html, "post");
    if (!boardPreview(content, "HTML") && !/<img\b/.test(content)) { setFailure("save"); return; }
    flight.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      const body = { title: title.trim(), content, contentFormat: "HTML" as const, secret, notice };
      if (id === undefined) await createPost(code, body);
      else await updatePost(code, id, body);
      await queryClient.invalidateQueries({ queryKey: ["board"], refetchType: "none" });
      if (getNicknameScope(useAuthStore.getState()) === nicknameScope) guard.finish(() => { router.replace(fallback); router.refresh(); });
    } catch (error) { setFailure(isNicknameRequired(error) ? "nickname" : "save"); }
    finally { flight.current = false; setBusy(false); }
  }
  return <main className="mx-auto w-full max-w-4xl py-4 sm:py-6">
    <Card classNames={{ body: "!p-5 sm:!p-6" }}>
      <h1 className="text-2xl font-bold">{label}</h1>
      <p className="mb-5 text-sm text-(--ant-color-text-secondary)">{t(id === undefined ? "board.writeDescription" : "board.editDescription", { board: boardName ?? code })}</p>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="grid gap-2">
          <label htmlFor="board-title" className="text-sm font-semibold">{t("board.postTitle")}</label>
          <Input id="board-title" placeholder={t("board.titlePlaceholder")} value={title} maxLength={200} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="space-y-2">
          <div className="text-sm font-semibold">{t("board.content")}</div>
          <BoardRichEditor t={t} kind="post" initial={initial} disabled={busy} onChange={(html, valid) => { setBaseline((previous) => previous ?? html); setDraft({ html, valid }); }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Checkbox checked={secret} disabled={busy} aria-describedby={secretDescriptionId} onChange={(event) => setSecret(event.target.checked)}>{t("board.secret")}</Checkbox>
          {canPin && <Checkbox checked={notice} disabled={busy} onChange={(event) => setNotice(event.target.checked)}>{t("board.pin")}</Checkbox>}
          <p id={secretDescriptionId} className="basis-full text-sm text-(--ant-color-text-secondary)">{t("board.secretDescription")}</p>
        </div>
        {failure === "nickname" && <NicknameRequired locale={locale} t={t} />}
        {failure === "save" && <Alert type="error" title={t("board.saveError")} />}
        <div className="flex justify-end gap-2">
          <Button disabled={busy} onClick={() => guard.request(() => router.replace(fallback))}>{t("board.cancel")}</Button>
          <Button type="primary" htmlType="submit" loading={busy} disabled={!title.trim() || !draft.valid}>{t("board.save")}</Button>
        </div>
      </form>
    </Card>
    <CommonModal open={guard.open} title={t("board.discardTitle")} confirmText={t("board.discard")} cancelText={t("board.cancel")}
      onConfirm={guard.confirm} onCancel={guard.cancel} closeOnBackdropClick={false}>{t("board.discardDescription")}</CommonModal>
  </main>;
}
