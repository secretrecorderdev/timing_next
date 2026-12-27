import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as content from "../../../utils/boardContent.ts";

function imageTools() {
  const source = readFileSync(new URL("./boardEditorImages.ts", import.meta.url), "utf8");
  const context = { exports: {}, require: (id) => {
    assert.equal(id, "../../../utils/boardContent");
    return content;
  } };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
  return context.exports;
}

function editorFixture(images = []) {
  const calls = [];
  const doc = { descendants: (visit) => images.forEach((src) => visit({ type: { name: "image" }, attrs: { src } })) };
  const chain = { focus: () => chain, insertContentAt: (...args) => { calls.push(args); return chain; }, run: () => true };
  return { calls, editor: { state: { doc, selection: { from: 3, to: 3 } }, isEditable: true, isDestroyed: false, chain: () => chain } };
}

const png = { type: "image/png", size: 3 };
const first = "data:image/png;base64,YWJj";
const second = "data:image/png;base64,ZGVm";

test("inserts multiple images in selection order at the saved caret in one command", async () => {
  const { captureBoardImageTarget, insertBoardImages } = imageTools();
  const { editor, calls } = editorFixture();
  const target = captureBoardImageTarget(editor);
  editor.state.selection = { from: 9, to: 9 };
  let reads = 0;
  assert.equal(await insertBoardImages(editor, target, [png, png], async () => [first, second][reads++]), true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [[{ from: 3, to: 3 }, [
    { type: "image", attrs: { src: first } }, { type: "image", attrs: { src: second } },
  ]]]);
});

test("rejects invalid type, size, total bytes, and count before reading files", async () => {
  const { captureBoardImageTarget, insertBoardImages } = imageTools();
  const max = content.MAX_BOARD_IMAGE_BYTES;
  for (const [existing, files] of [
    [[], [{ type: "image/svg+xml", size: 3 }]], [[], [{ ...png, size: max + 1 }]],
    [[first], [{ ...png, size: max }, { ...png, size: max }]], [[first, first, first, first], [png]],
  ]) {
    const { editor, calls } = editorFixture(existing);
    assert.equal(await insertBoardImages(editor, captureBoardImageTarget(editor), files, () => assert.fail("read rejected file")), false);
    assert.equal(calls.length, 0);
  }
});

test("does not insert if the editor document changed while files were being read", async () => {
  const { captureBoardImageTarget, insertBoardImages } = imageTools();
  const { editor, calls } = editorFixture();
  const target = captureBoardImageTarget(editor);
  assert.equal(await insertBoardImages(editor, target, [png], async () => {
    editor.state.doc = { ...editor.state.doc };
    return first;
  }), false);
  assert.equal(calls.length, 0);
});
