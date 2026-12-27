"use client";

import { Alert, Button, Select, theme } from "antd";
import { PictureOutlined } from "@ant-design/icons";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import type { TFunction } from "i18next";
import { isBoardHttpUrl, sanitizeBoardHtml, type ContentKind } from "../../../utils/boardContent";
import { captureBoardImageTarget, insertBoardImages } from "./boardEditorImages";

const sizes = [14, 16, 18, 20, 24, 28, 32].map((size) => ({ value: `${size}px`, label: size }));
export function BoardRichEditorClient({ t, initial = "", kind, disabled, onChange }: {
  t: TFunction; initial?: string; kind: ContentKind; disabled?: boolean;
  onChange: (html: string, hasContent: boolean) => void;
}) {
  const [imageError, setImageError] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const pickerTarget = useRef<{ editor: Editor; selection: ReturnType<typeof captureBoardImageTarget> } | null>(null);
  const readingImages = useRef(false);

  async function addImages(targetEditor: Editor, target: ReturnType<typeof captureBoardImageTarget>, files: File[]) {
    if (readingImages.current) return;
    readingImages.current = true;
    setImageError(false);
    try {
      const inserted = await insertBoardImages(targetEditor, target, files);
      if (!inserted && !targetEditor.isDestroyed) setImageError(true);
    } finally {
      readingImages.current = false;
    }
  }

  const { token } = theme.useToken();
  const colors = [token.colorText, token.colorError, token.colorWarning, token.colorSuccess, token.colorInfo, token.purple];
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ link: kind === "post" ? {
      autolink: true, linkOnPaste: true, openOnClick: false, defaultProtocol: "https",
      isAllowedUri: (url) => isBoardHttpUrl(url),
    } : false }), TextStyle, Color, FontSize, Image.configure({ allowBase64: true }), Placeholder.configure({ placeholder: t("board.contentPlaceholder") })],
    content: initial,
    onCreate: ({ editor }) => onChange(editor.getHTML(), !!editor.getText().trim() || /<img\b/.test(editor.getHTML())),
    onUpdate: ({ editor }) => { const html = editor.getHTML(); onChange(html, !!editor.getText().trim() || /<img\b/.test(html)); },
    editorProps: {
      transformPastedHTML: (html) => sanitizeBoardHtml(html, kind),
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": t("board.content"), class: `board-rich-body outline-none p-3 ${kind === "post" ? "min-h-56" : "min-h-20"}` },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items ?? []).filter((item) => item.kind === "file" && item.type.startsWith("image/"));
        if (!items.length) return false;
        const files = items.map((item) => item.getAsFile()).filter((file): file is File => file !== null);
        if (editor && !editor.isDestroyed && editor.isEditable) {
          if (files.length !== items.length) setImageError(true);
          else void addImages(editor, captureBoardImageTarget(editor), files);
        }
        return true;
      },
    },
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  const selection = useEditorState({ editor, selector: ({ editor }) => editor && ({
    ...(editor.getAttributes("textStyle") as { fontSize?: string; color?: string }),
    bold: editor.isActive("bold"), italic: editor.isActive("italic"), underline: editor.isActive("underline"), strike: editor.isActive("strike"),
  }) });
  const inactive = !editor || disabled;
  const pickerColor = selection?.color ?? token.colorTextBase;
  const nativeColor = /^#[\da-f]{3}$/i.test(pickerColor)
    ? pickerColor.replace(/[\da-f]/gi, "$&$&")
    : /^#[\da-f]{6}$/i.test(pickerColor) ? pickerColor : "#000000";
  return <div className="min-w-0 space-y-2">
    <div role="group" aria-label={t("board.formatting")} className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-(--ant-color-border-secondary) bg-(--ant-color-bg-container) p-2 shadow-sm">
      <Select aria-label={t("board.fontSize")} size="small" className="min-w-16" options={sizes} disabled={inactive} value={selection?.fontSize ?? (kind === "post" ? "16px" : "14px")}
        onChange={(value) => editor?.chain().focus().setFontSize(value).run()} />
      <input type="color" aria-label={t("board.color")} disabled={inactive} className="h-7 w-8 cursor-pointer rounded border border-(--ant-color-border) bg-(--ant-color-bg-container)"
        value={nativeColor} onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()} />
      <div className="flex flex-wrap gap-1">
        {colors.map((color, index) => <button type="button" key={index} aria-label={t("board.colorOption", { number: index + 1 })}
          aria-pressed={selection?.color === color} disabled={inactive}
          className="size-5 cursor-pointer rounded-full border border-(--ant-color-border) disabled:cursor-not-allowed aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-primary"
          style={{ backgroundColor: color }} onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().setColor(color).run()} />)}
      </div>
      {([
        ["bold", () => editor?.chain().focus().toggleBold().run()],
        ["italic", () => editor?.chain().focus().toggleItalic().run()],
        ["underline", () => editor?.chain().focus().toggleUnderline().run()],
        ["strike", () => editor?.chain().focus().toggleStrike().run()],
      ] as const).map(([mark, action]) => <Button key={mark} size="small" disabled={inactive} aria-pressed={!!selection?.[mark]}
        type={selection?.[mark] ? "primary" : "default"} onMouseDown={(event) => event.preventDefault()} onClick={action}>{t(`board.${mark}`)}</Button>)}
      <Button size="small" htmlType="button" icon={<PictureOutlined />} className="min-h-9 min-w-9" disabled={inactive}
        aria-label={t("board.insertImage")} title={t("board.insertImage")} onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (!editor || !imageInput.current || !editor.isEditable || readingImages.current) return;
          pickerTarget.current = { editor, selection: captureBoardImageTarget(editor) };
          imageInput.current.click();
        }} />
      <input ref={imageInput} type="file" accept="image/*" multiple hidden disabled={inactive} onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        const target = pickerTarget.current;
        pickerTarget.current = null;
        if (target && target.editor === editor && files.length) void addImages(target.editor, target.selection, files);
      }} />
    </div>
    <div className={`rounded-md border border-(--ant-color-border) focus-within:border-primary ${kind === "post" ? "min-h-56" : "min-h-20"}`}>
      <EditorContent editor={editor} />
    </div>
    {imageError && <Alert type="warning" title={t("board.imageError")} />}
  </div>;
}
