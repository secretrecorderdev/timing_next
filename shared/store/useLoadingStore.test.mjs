import assert from "node:assert/strict";
import test from "node:test";
import { selectGlobalLoading, useLoadingStore } from "./useLoadingStore.ts";

const visible = () => selectGlobalLoading(useLoadingStore.getState());

test("겹친 조회는 각자 끝나야 로딩이 꺼지고 정리를 반복해도 안전하다", () => {
  const { beginGlobalLoading } = useLoadingStore.getState();
  const endFirst = beginGlobalLoading();
  const endSecond = beginGlobalLoading();
  assert.equal(visible(), true);
  endFirst();
  endFirst();
  assert.equal(visible(), true);
  endSecond();
  assert.equal(visible(), false);
});

test("기존 로딩 호출이 종료되어도 진행 중인 새로고침 표시를 끄지 않는다", () => {
  const { beginGlobalLoading, setGlobalLoading } = useLoadingStore.getState();
  setGlobalLoading(true);
  assert.equal(visible(), true);
  const finish = beginGlobalLoading();
  setGlobalLoading(false);
  assert.equal(visible(), true);
  finish();
  assert.equal(visible(), false);
});
