import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(
  readFileSync(new URL("./TimingAntdProviderClient.tsx", import.meta.url), "utf8"),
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
      if (id.endsWith("/themeTokens")) return {
        themeColorTokens: {
          primary: { default: "#10b981", hover: "#059669", active: "#047857" },
        },
      };
      return require(id);
    },
  };

  vm.runInNewContext(outputText, context);
  return context.exports.TimingAntdProviderClient({ children: "content", locale });
}

test("Ant Design은 시스템 다크 모드와 무관하게 라이트 테마만 사용한다", () => {
  const provider = renderProvider();

  assert.equal(provider.props.theme.algorithm, "light");
});

test("Ant Design primary 색상은 공통 토큰을 사용한다", () => {
  const token = renderProvider().props.theme.token;

  assert.equal(token.colorPrimary, "#10b981");
  assert.equal(token.colorPrimaryHover, "#059669");
  assert.equal(token.colorPrimaryActive, "#047857");
});
