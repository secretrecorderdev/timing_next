import assert from "node:assert/strict";
import test from "node:test";

import { bgColorMap, borderColorMap, textColorMap } from "./colors.ts";

test("secondary 색상은 공통 semantic token 클래스를 사용한다", () => {
  assert.deepEqual(textColorMap.secondary, {
    default: "text-secondary",
    hover: "hover:text-secondary-hover",
    active: "active:text-secondary-active",
    disabled: "text-gray-500",
  });
  assert.deepEqual(bgColorMap.secondary, {
    default: "bg-secondary",
    hover: "hover:bg-secondary-hover",
    active: "active:bg-secondary-active",
    disabled: "bg-gray-300",
  });
  assert.deepEqual(borderColorMap.secondary, {
    default: "border-secondary",
    hover: "hover:border-secondary-hover",
    active: "active:border-secondary-active",
    disabled: "border-gray-300",
  });
});

test("primary 색상도 같은 semantic token 클래스를 사용한다", () => {
  assert.deepEqual(textColorMap.primary, {
    default: "text-primary",
    hover: "hover:text-primary-hover",
    active: "active:text-primary-active",
    disabled: "text-gray-500",
  });
  assert.equal(bgColorMap.primary.default, "bg-primary");
  assert.equal(borderColorMap.primary.default, "border-primary");
});
