import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { closeTopmostCommonModal, registerCommonModalBackHandler, resetCommonModalBackStack } from "../../../lib/commonModalBackStack.ts";

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(new URL("./CommonModalClient.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
});

function render(props) {
  const context = {
    exports: {},
    require(id) {
      if (id === "react") return { useEffect: (effect) => effect(), useRef: (current) => ({ current }) };
      if (id.endsWith("/commonModalBackStack")) return { registerCommonModalBackHandler };
      return require(id);
    },
  };
  vm.runInNewContext(outputText, context);
  return context.exports.default({ open: true, children: "body", ...props });
}

test.afterEach(resetCommonModalBackStack);

test("기본 모달 크기는 Ant Design 기본값과 반응형 동작을 사용한다", () => {
  const modal = render({});

  assert.equal(modal.props.width, undefined);
  assert.equal(modal.props.className, undefined);
});

test("모달 너비는 Ant Design width 속성으로 전달한다", () => {
  const modal = render({ width: 448 });

  assert.equal(modal.props.width, 448);
  assert.equal(modal.props.className, undefined);
});

test("버튼 두 개는 Ant Design 기본 footer와 동작을 사용한다", () => {
  const actions = [];
  const modal = render({
    cancelText: "나중에", confirmText: "계속", cancelDisabled: true, confirmDisabled: true,
    onCancel: () => actions.push("cancel"), onConfirm: () => actions.push("confirm"),
  });
  assert.equal(modal.type, require("antd").Modal);
  assert.equal(modal.props.footer, undefined);
  assert.equal(modal.props.cancelText, "나중에");
  assert.equal(modal.props.okText, "계속");
  assert.equal(modal.props.cancelButtonProps.disabled, true);
  assert.equal(modal.props.okButtonProps.disabled, true);
  modal.props.onCancel();
  modal.props.onOk();
  assert.deepEqual(actions, ["cancel", "confirm"]);
});

test("버튼 숨김 설정에 따라 Ant Design 기본 버튼만 골라 표시한다", () => {
  const OkBtn = () => null;
  const CancelBtn = () => null;
  const controls = { OkBtn, CancelBtn };
  const cancelOnly = render({ title: "알림 설정", cancelText: "닫기", hideConfirmButton: true });
  assert.equal(cancelOnly.props.title, "알림 설정");
  assert.equal(cancelOnly.props.cancelText, "닫기");
  assert.equal(cancelOnly.props.footer(null, controls).type, CancelBtn);
  assert.equal(render({ hideCancelButton: true }).props.footer(null, controls).type, OkBtn);
  assert.equal(render({ hideCancelButton: true, hideConfirmButton: true }).props.footer, null);
});

test("푸시 모달은 바깥 클릭과 Escape를 막고 Android 뒤로가기는 나중에 보기를 실행하지 않는다", () => {
  const actions = [];
  const modal = render({ closeOnBackdropClick: false, onCancel: () => actions.push("snooze"), onBack: () => actions.push("back") });
  assert.equal(modal.props.mask.closable, false);
  assert.equal(modal.props.keyboard, false);
  assert.equal(closeTopmostCommonModal(), true);
  assert.deepEqual(actions, ["back"]);
  modal.props.onCancel();
  assert.deepEqual(actions, ["back", "snooze"]);
});
