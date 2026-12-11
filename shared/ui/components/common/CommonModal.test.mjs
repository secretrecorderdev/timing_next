import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { closeTopmostCommonModal, registerCommonModalBackHandler, resetCommonModalBackStack } from "../../../lib/commonModalBackStack.ts";

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(new URL("./CommonModal.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
});

function render(props) {
  const context = {
    exports: {},
    require(id) {
      if (id === "react") return { useEffect: (effect) => effect(), useRef: (current) => ({ current }) };
      if (id.endsWith("/commonModalBackStack")) return { registerCommonModalBackHandler };
      if (id.endsWith("/CommonUtils")) return { cn: (...values) => values.filter(Boolean).join(" ") };
      if (id.startsWith("@/")) return { Button: "button", Text: "span" };
      return require(id);
    },
  };
  vm.runInNewContext(outputText, context);
  return context.exports.default({ open: true, children: "body", ...props });
}

test.afterEach(resetCommonModalBackStack);

test("기본 모달 너비는 모바일과 웹에서 좁은 크기를 사용한다", () => {
  const modal = render({});

  assert.equal(modal.props.width, "calc(100% - 48px)");
  assert.match(modal.props.className, /(?:^|\s)max-w-sm(?:\s|$)/);
});

test("Ant Design Modal에서 안내와 닫기 버튼만 표시한다", () => {
  const modal = render({ title: "알림 설정", cancelText: "닫기", hideConfirmButton: true });
  assert.equal(modal.type, require("antd").Modal);
  assert.equal(modal.props.title, "알림 설정");
  const buttons = modal.props.footer.props.children.filter(Boolean);
  assert.equal(buttons.length, 1);
  assert.equal(buttons[0].type, require("antd").Button);
  assert.equal(buttons[0].props.children, "닫기");
});

test("푸시 모달은 바깥 클릭과 Escape를 막고 Android 뒤로가기는 나중에 보기를 실행하지 않는다", () => {
  const actions = [];
  const modal = render({ closeOnBackdropClick: false, onCancel: () => actions.push("snooze"), onBack: () => actions.push("back") });
  assert.equal(modal.props.mask.closable, false);
  assert.equal(modal.props.keyboard, false);
  assert.equal(closeTopmostCommonModal(), true);
  assert.deepEqual(actions, ["back"]);
  modal.props.footer.props.children[0].props.onClick();
  assert.deepEqual(actions, ["back", "snooze"]);
});
