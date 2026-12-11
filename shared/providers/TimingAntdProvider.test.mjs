import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(
  readFileSync(new URL("./TimingAntdProvider.tsx", import.meta.url), "utf8"),
  {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  },
);

function renderProvider(locale = "ko") {
  const context = {
    exports: {},
    require(id) {
      if (id === "antd") {
        return {
          ConfigProvider: "config-provider",
          theme: { defaultAlgorithm: "light", darkAlgorithm: "dark" },
        };
      }
      if (id === "react") {
        return { useSyncExternalStore: () => true };
      }
      if (id === "antd/locale/en_US") return "en";
      if (id === "antd/locale/ko_KR") return "ko";
      return require(id);
    },
  };

  vm.runInNewContext(outputText, context);
  return context.exports.TimingAntdProvider({ children: "content", locale });
}

test("Ant Design은 시스템 다크 모드와 무관하게 라이트 테마만 사용한다", () => {
  const provider = renderProvider();

  assert.equal(provider.props.theme.algorithm, "light");
});
