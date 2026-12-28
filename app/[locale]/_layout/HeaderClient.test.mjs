import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import { getPageRefreshTarget } from "../../../shared/lib/pageRefresh.ts";
import * as boardRoutes from "../../../domains/board/utils/boardRoutes.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./HeaderClient.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

function getNodes(tree) {
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...[tree.props?.children].flat(Infinity).flatMap(getNodes)];
}

for (const [path, visible] of [
  ["/ko/timing", true], ["/ko/hold", true], ["/ko/item/005930", true],
  ["/en/item/005930/", true], ["/ko/item", false], ["/ko/login", false], ["/ko/board", false],
  ["/en/board/trade", false], ["/ko/board/detail/trade/41", false], ["/ko/board/edit/trade/41", false],
]) {
  test(`${path}의 거래 유형 필터 표시 범위`, () => {
    let cycled = false;
    const noop = () => null;
    let toggled = false;
    let refresh;
    const state = { status: "authenticated", user: { nickName: "토버" }, tradeTypeFilter: "short", viewMode: "detailed", cycleTradeTypeFilter: () => { cycled = true; }, toggleViewMode: () => { toggled = true; } };
    let storedNickname = "토버";
    const useStore = (select) => select ? select(state) : {};
    const context = {
      exports: {},
      require: (id) => {
        if (id === "react") return { useState: (initial) => [initial, noop] };
        if (id === "react/jsx-runtime") return require(id);
        if (id === "next/navigation") return { usePathname: () => path };
        if (id === "antd") return { Avatar: "Avatar", Button: "Button", Dropdown: "Dropdown", theme: { useToken: () => ({ token: {} }) } };
        if (id === "@ant-design/icons") return new Proxy({}, { get: (_, name) => name });
        if (id === "@tanstack/react-query") return {
          useQuery: ({ enabled }) => ({ data: enabled ? { nickname: storedNickname } : undefined }),
          useQueryClient: () => ({ refetchQueries: (filters) => { refresh = filters; } }),
        };
        if (id.endsWith("/boardRoutes")) return boardRoutes;
        if (id.endsWith("/nicknameApi")) return { getNicknameScope: () => "member-session", getBoardNickname: noop };
        if (id.endsWith("/pageRefresh")) return { getPageRefreshTarget };
        if (id.includes("/store/")) return new Proxy({}, { get: () => useStore });
        return new Proxy({ default: noop }, { get: (target, key) => target[key] ?? noop });
      },
    };
    vm.runInNewContext(outputText, context);
    const tree = getNodes(context.exports.HeaderClient());
    const toolbar = tree.find((node) => node.props?.["aria-label"] === "기능 메뉴");
    assert.match(toolbar.props.className, /sm:grid-cols-\[repeat\(3,2\.75rem\)_auto_auto\]/);
    const buttons = getNodes(toolbar).filter((node) => node.type === "button");
    assert.equal(buttons.length, 5);
    const [button, iconToggle] = buttons;
    assert.equal(button.props.disabled, !visible);
    const boardKeys = {
      "/ko/board": [["all", "list"]],
      "/en/board/trade": [["trade", "list"]],
      "/ko/board/detail/trade/41": [["trade", "detail", 41], ["trade", "comments", 41]],
    }[path];
    const refreshButton = buttons.find((node) => node.props["aria-label"] === "새로고침");
    assert.equal(refreshButton.props.disabled, !(boardKeys || getPageRefreshTarget(path)));
    if (boardKeys) {
      refreshButton.props.onClick();
      assert.equal(refresh.type, "active");
      const keys = [["all", "list"], ["trade", "list"], ["trade", "detail", 41], ["trade", "comments", 41],
        ["trade", "detail", 42], ["trade", "edit", 41], ["free", "comments", 41]];
      assert.deepEqual(keys.filter((key) => refresh.predicate({ queryKey: ["board", "public", ...key] })), boardKeys);
      assert.equal(refresh.predicate({ queryKey: ["other", "public", ...boardKeys[0]] }), false);
    }
    assert.equal(iconToggle.props.title, "아이콘 숨기기");
    assert.ok(buttons.every((node) => node.props.className.includes("flex-col")));
    assert.deepEqual(buttons.map((node) => getNodes(node).find((child) => child.type === "span").props.children),
      [visible ? "하락" : "전체", "아이콘 표시", "새로고침", "알림 안내", "소리 꺼짐"]);
    if (path === "/ko/timing") {
      const { props } = tree.find((node) => node.type === "Dropdown");
      assert.equal(props.children.props.icon.props.style.fontSize, 22);
      const [profile, divider, mypage, logoutDivider, logout] = props.menu.items;
      const profileNodes = getNodes(profile.label);
      assert.ok(profileNodes.some((node) => node.type === "Avatar"));
      assert.ok(profileNodes.some((node) => node.props?.children === "토버님"));
      for (const [user, expected] of [
        [{ displayNickname: "  타이밍  ", nickName: "토버" }, "타이밍님"],
        [{ nickName: "Google 이름" }, "회원님"],
      ]) {
        storedNickname = null;
        state.user = user;
        const dropdown = getNodes(context.exports.HeaderClient()).find((node) => node.type === "Dropdown");
        assert.ok(getNodes(dropdown.props.menu.items[0].label).some((node) => node.props?.children === expected));
      }
      assert.ok(profileNodes.some((node) => node.props?.children === "일반 회원"));
      assert.equal(divider.type, "divider");
      assert.equal(mypage.label.props.href, "/ko/mypage");
      assert.equal(mypage.icon.type, "IdcardOutlined");
      assert.equal(logoutDivider.type, "divider");
      assert.equal(logout.icon.type, "LogoutOutlined");
      assert.equal(logout.label, "로그아웃");
      assert.equal(props.menu.items.length, 5);
    }
    if (visible) {
      assert.ok(button.props.className.includes("text-purple-600"));
      button.props.onClick();
      assert.equal(cycled, true);
    }
    if (!iconToggle.props.disabled) iconToggle.props.onClick();
    assert.equal(toggled, !path.includes("/board"));
  });
}
