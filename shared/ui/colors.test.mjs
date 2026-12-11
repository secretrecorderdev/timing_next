import assert from "node:assert/strict";
import test from "node:test";

import { bgColorMap, borderColorMap, textColorMap } from "./colors.ts";

test("secondary 색상은 Slate Gray 계열을 사용한다", () => {
  assert.deepEqual(textColorMap.secondary, {
    default: "text-slate-500",
    hover: "hover:text-slate-600",
    active: "active:text-slate-700",
    disabled: "text-gray-500",
  });
  assert.deepEqual(bgColorMap.secondary, {
    default: "bg-slate-500",
    hover: "hover:bg-slate-600",
    active: "active:bg-slate-700",
    disabled: "bg-gray-300",
  });
  assert.deepEqual(borderColorMap.secondary, {
    default: "border-slate-500",
    hover: "hover:border-slate-600",
    active: "active:border-slate-700",
    disabled: "border-gray-300",
  });
});
