import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./LoginPageClient.tsx", import.meta.url), "utf8");

test("로그인 성공 토스트는 사용자용 완료 문구만 표시한다", () => {
  assert.match(source, /showToast\("로그인 되었습니다\."\)/);
  assert.doesNotMatch(source, /access token 발급/);
});
