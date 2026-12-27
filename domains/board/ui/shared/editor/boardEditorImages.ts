import type { Editor } from "@tiptap/react";
import { boardImageDataBytes, isBoardImageAllowed } from "../../../utils/boardContent";

// Keep the editor's preflight limits aligned with the server's BoardContent limits.
const MAX_IMAGES = 4;
const MAX_TOTAL_IMAGE_BYTES = 6 * 1024 * 1024;

export function captureBoardImageTarget(editor: Editor) {
  const { doc, selection: { from, to } } = editor.state;
  return { doc, from, to };
}

type ImageTarget = ReturnType<typeof captureBoardImageTarget>;

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const fail = () => reject(new Error("Image could not be read"));
    reader.onerror = reader.onabort = fail;
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : fail();
    reader.readAsDataURL(file);
  });
}

export async function insertBoardImages(editor: Editor, target: ImageTarget, files: readonly File[], read = readImage) {
  const targetIsCurrent = () => !editor.isDestroyed && editor.isEditable && editor.state.doc === target.doc;
  if (!targetIsCurrent() || !files.length || files.length > MAX_IMAGES || !files.every(isBoardImageAllowed)) return false;

  let count = 0;
  let bytes = 0;
  target.doc.descendants((node) => {
    if (node.type.name !== "image") return;
    count++;
    bytes += boardImageDataBytes(node.attrs.src) ?? 0;
  });
  if (count + files.length > MAX_IMAGES || bytes + files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_IMAGE_BYTES) return false;

  try {
    const sources = await Promise.all(files.map(read));
    for (let index = 0; index < sources.length; index++) {
      if (boardImageDataBytes(sources[index]) !== files[index].size) return false;
    }
    // A changed document invalidates the captured range; never insert at a stale position.
    if (!targetIsCurrent()) return false;
    return editor.chain().focus().insertContentAt({ from: target.from, to: target.to },
      sources.map((src) => ({ type: "image", attrs: { src } }))).run();
  } catch {
    return false;
  }
}
