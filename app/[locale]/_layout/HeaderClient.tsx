"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar, Button, Dropdown, theme, type MenuProps } from "antd";
import { BellOutlined, EyeInvisibleOutlined, EyeOutlined, FallOutlined, IdcardOutlined, LogoutOutlined, MutedOutlined, ReloadOutlined, RiseOutlined, SoundOutlined, UnorderedListOutlined, UserOutlined } from "@ant-design/icons";
import { usePathname } from "next/navigation";
import { logoutWebSession, restoreWebSession } from "@/domains/auth/services/webAuthSession";
import { getBoardNickname, getNicknameScope } from "@/domains/board/api/nicknameApi";
import { getBoardRefreshTarget } from "@/domains/board/utils/boardRoutes";
import {
  detectNotificationRuntime,
  type NotificationRuntime,
} from "@/shared/lib/notificationRuntime";
import CommonModalClient from "@/shared/ui/components/common/CommonModalClient";
import NotificationPlatformModalClient from "@/shared/ui/components/common/NotificationPlatformModalClient";
import { Text } from "../../../shared/ui/primitives/text/Text";
import { playNotificationSound, unlockNotificationSound } from "@/shared/lib/notificationSound";
import { useAuthStore } from "@/shared/store/useAuthStore";
import { useNotificationStore } from "@/shared/store/useNotificationStore";
import { usePageRefreshStore } from "@/shared/store/usePageRefreshStore";
import { useTradeViewStore } from "@/shared/store/useTradeViewStore";
import { useToastStore } from "@/shared/store/useToastStore";
import { getPageRefreshTarget } from "@/shared/lib/pageRefresh";
import { getAndroidNotificationToggleAction } from "@/shared/lib/notificationPrompt";
import {
  getTimingAndroidBridgeClient,
  isTimingAndroidApp,
} from "@/shared/lib/timingAndroidBridge";

interface HeaderProps {
  isAndroidApp?: boolean;
  androidNotificationEnabled?: boolean;
  onOpenAndroidNotificationPrompt?: () => void;
  onAndroidNotificationDisabled?: () => void;
}

const iconButton = "inline-flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-md px-1 py-1 text-[22px] leading-none focus-visible:outline-2 focus-visible:outline-primary enabled:hover:bg-primary/5 disabled:cursor-not-allowed disabled:text-gray-400 sm:flex-row";
const iconLabel = "whitespace-nowrap text-[10px] leading-tight font-semibold";
const iconColor = (active: boolean) => active ? "text-primary" : "text-gray-500";

export function HeaderClient({
  isAndroidApp = false,
  androidNotificationEnabled = false,
  onOpenAndroidNotificationPrompt,
  onAndroidNotificationDisabled,
}: HeaderProps = {}) {
  const pathname = usePathname() ?? "/ko/timing";
  const localePrefix = pathname.match(/^\/(ko|en)(?=\/|$)/)?.[0] ?? "/ko";
  const refreshTarget = getPageRefreshTarget(pathname);
  const boardRefreshTarget = getBoardRefreshTarget(pathname);
  const canRefresh = Boolean(refreshTarget || boardRefreshTarget);
  const queryClient = useQueryClient();
  const isBoard = /^\/(?:ko|en)\/board(?:\/|$)/.test(pathname);
  const { showToast } = useToastStore();
  const requestRefresh = usePageRefreshStore((state) => state.requestRefresh);
  const tradeTypeFilter = useTradeViewStore((state) => state.tradeTypeFilter);
  const cycleTradeTypeFilter = useTradeViewStore((state) => state.cycleTradeTypeFilter);
  const tradeViewMode = useTradeViewStore((state) => state.viewMode);
  const toggleTradeViewMode = useTradeViewStore((state) => state.toggleViewMode);
  const soundEnabled = useNotificationStore((state) => state.soundEnabled);
  const setSoundEnabled = useNotificationStore((state) => state.setSoundEnabled);
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const nicknameScope = useAuthStore(getNicknameScope);
  const nickname = useQuery({
    queryKey: ["header-board-nickname", nicknameScope],
    queryFn: ({ signal }) => getBoardNickname(nicknameScope!, signal),
    enabled: nicknameScope !== null && user?.displayNickname === undefined,
    gcTime: 0,
    staleTime: 60_000,
    retry: false,
  });
  const displayNickname = (user?.displayNickname === undefined ? nickname.data?.nickname : user.displayNickname)?.trim();
  const greeting = displayNickname ? `${displayNickname}님` : "회원님";
  const { token } = theme.useToken();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [notificationModalRuntime, setNotificationModalRuntime] = useState<
    Exclude<NotificationRuntime, "ANDROID_APP"> | null
  >(null);

  const getNotificationRuntime = () =>
    detectNotificationRuntime({
      isAndroidApp: isTimingAndroidApp(),
      iosBridge: window.TimingIOS,
      navigator,
    });

  const handleToggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      showToast("알림 소리를 껐습니다");
      return;
    }

    const unlocked = await unlockNotificationSound();
    setSoundEnabled(unlocked);

    if (unlocked) {
      await playNotificationSound();
    }

    showToast(unlocked ? "알림 소리를 켰습니다" : "이 브라우저에서는 먼저 화면을 터치/클릭해야 소리가 납니다");
  };

  const handleNotificationClick = async () => {
    const runtime = getNotificationRuntime();
    if (runtime !== "ANDROID_APP") {
      setNotificationModalRuntime(runtime);
      return;
    }

    const bridge = getTimingAndroidBridgeClient();
    if (!bridge) {
      showToast("Android 앱 알림 기능이 아직 연결되지 않았습니다.");
      return;
    }

    try {
      const current = await bridge.getNotificationEnabled();
      if (getAndroidNotificationToggleAction(current) === "OPEN_PROMPT") {
        onOpenAndroidNotificationPrompt?.();
        return;
      }

      await bridge.setNotificationEnabled(false);
      onAndroidNotificationDisabled?.();
      showToast("푸시 알림을 껐습니다.");
    } catch (error) {
      console.error("[notification] failed to update Android notification status", error);
      showToast("푸시 알림 설정을 변경하지 못했습니다.");
    }
  };

  const handleRefresh = () => {
    if (boardRefreshTarget) {
      const { code, id } = boardRefreshTarget;
      void queryClient.refetchQueries({
        type: "active",
        predicate: ({ queryKey: [domain, , category, kind, postId] }) =>
          domain === "board" && category === code && (id === null ? kind === "list"
            : postId === id && (kind === "detail" || kind === "comments")),
      }, { cancelRefetch: false });
    } else if (refreshTarget) {
      requestRefresh(refreshTarget);
    }
  };

  const userMenu: MenuProps["items"] = authStatus === "authenticated"
    ? [
        { key: "profile", type: "group", label: <div className="flex items-center gap-2 pb-2 pt-1">
          <Avatar size={40} icon={<UserOutlined />} style={{ backgroundColor: token.colorPrimaryBg, color: token.colorPrimaryText }} />
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold" style={{ color: token.colorText }} title={greeting}>{greeting}</span>
            <span className="mt-1 block text-sm" style={{ color: token.colorTextSecondary }}>일반 회원</span>
          </div>
        </div> },
        { key: "profile-divider", type: "divider" },
        { key: "mypage", label: <Link href={`${localePrefix}/mypage`}>{localePrefix === "/en" ? "My page" : "마이페이지"}</Link>, icon: <IdcardOutlined /> },
        { key: "logout-divider", type: "divider" },
        { key: "logout", label: "로그아웃", icon: <LogoutOutlined />, onClick: () => setLogoutModalOpen(true) },
      ]
    : authStatus === "unavailable"
      ? [{ key: "retry", label: "로그인 확인 재시도", onClick: () => void restoreWebSession() }]
      : authStatus === "checking" || authStatus === "signingOut"
        ? [{ key: "pending", disabled: true, label: authStatus === "checking" ? "로그인 확인 중…" : "로그아웃 중…" }]
        : [{ key: "login", label: <Link href={`${localePrefix}/login`}>로그인</Link> }];
  const canFilter = refreshTarget !== null || /^\/(ko|en)\/item\/[^/]+\/?$/.test(pathname);
  const filter = canFilter ? tradeTypeFilter : "all";
  const filterLabel = filter === "buy" ? "상승" : filter === "short" ? "하락" : "전체";
  const filterTitle = filter === "buy" ? "매수만" : filter === "short" ? "대주매도만" : "전체";
  const iconsVisible = tradeViewMode === "detailed";
  const iconToggleTitle = iconsVisible ? "아이콘 숨기기" : "아이콘 표시";
  const notificationStatus = isAndroidApp ? `알림 ${androidNotificationEnabled ? "켜짐" : "꺼짐"}` : "알림 안내";
  const notificationLabel = isAndroidApp ? notificationStatus : "앱 알림 안내";
  const soundLabel = `소리 ${soundEnabled ? "켜짐" : "꺼짐"}`;

  return (
    <header className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-b border-white/10 py-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:py-3">
      <div className="flex min-w-0 items-center gap-x-4">
        <Link
          href="/"
          className="flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap font-bold text-primary"
        >
          <Image
            src="/assets/images/header/logo_image_green.png"
            alt="타이밍 로고"
            width={36}
            height={36}
            priority
            className="me-2 h-8 w-auto sm:h-9"
          />
          <Text as="span" size="xl" variant="heading">
            The
          </Text>
          <Text as="span" color="primary" size="xl" variant="heading">
            Timing
          </Text>
        </Link>

        <div className="hidden items-center gap-1 whitespace-nowrap font-bold text-primary sm:flex">
          <Text as="span" size="md" variant="heading">
            주식은
          </Text>
          <Text className="mt-0" as="span" color="primary" size="md" variant="heading">
            타이밍
          </Text>
        </div>
      </div>

      <div className="col-start-2 row-start-1 flex items-center justify-end sm:col-start-3">
        <Dropdown trigger={["click"]} menu={{ items: userMenu, style: authStatus === "authenticated" ? { width: 210, padding: 8, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: token.borderRadiusLG } : undefined }} placement="bottomRight">
          <Button type="text" className="min-h-11 min-w-11" aria-label="사용자 메뉴" aria-haspopup="menu" icon={<UserOutlined style={{ fontSize: 22 }} />} />
        </Dropdown>
      </div>

      <div role="group" aria-label="기능 메뉴" className="col-span-2 row-start-2 grid grid-cols-5 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:grid-cols-[repeat(3,2.75rem)_auto_auto]">
        <button type="button" disabled={!canFilter} onClick={cycleTradeTypeFilter}
          aria-label={`거래 유형: ${filterLabel} (${filterTitle})`} title={filterTitle}
          className={`${iconButton} ${filter === "buy" ? "text-red-600" : filter === "short" ? "text-purple-600" : "text-gray-500"}`}>
          {filter === "buy" ? <RiseOutlined aria-hidden="true" /> : filter === "short" ? <FallOutlined aria-hidden="true" /> : <UnorderedListOutlined aria-hidden="true" />}
          <span aria-hidden="true" className={`${iconLabel} sm:hidden`}>{filterLabel}</span>
        </button>
        <button type="button" disabled={isBoard} onClick={toggleTradeViewMode}
          aria-label="카드 아이콘 표시" title={iconToggleTitle} aria-pressed={iconsVisible}
          className={`${iconButton} ${iconColor(!isBoard && iconsVisible)}`}>
          {iconsVisible ? <EyeOutlined aria-hidden="true" /> : <EyeInvisibleOutlined aria-hidden="true" />}
          <span aria-hidden="true" className={`${iconLabel} sm:hidden`}>{iconsVisible ? "아이콘 표시" : "아이콘 숨김"}</span>
        </button>
        <button type="button" disabled={!canRefresh} onClick={handleRefresh} aria-label="새로고침" title="새로고침"
          className={`${iconButton} ${iconColor(canRefresh)}`}>
          <ReloadOutlined aria-hidden="true" />
          <span aria-hidden="true" className={`${iconLabel} sm:hidden`}>새로고침</span>
        </button>
        <button type="button" onClick={handleNotificationClick} aria-label={notificationLabel} title={notificationLabel}
          aria-pressed={isAndroidApp ? androidNotificationEnabled : undefined}
          className={`${iconButton} ${iconColor(androidNotificationEnabled)}`}>
          <BellOutlined aria-hidden="true" />
          <span aria-hidden="true" className={iconLabel}>{notificationStatus}</span>
        </button>
        <button type="button" onClick={() => void handleToggleSound()} aria-label={soundLabel} title={soundLabel}
          aria-pressed={soundEnabled} className={`${iconButton} ${iconColor(soundEnabled)}`}>
          {soundEnabled ? <SoundOutlined aria-hidden="true" /> : <MutedOutlined aria-hidden="true" />}
          <span aria-hidden="true" className={iconLabel}>{soundLabel}</span>
        </button>
      </div>

      <NotificationPlatformModalClient
        open={notificationModalRuntime !== null}
        runtime={notificationModalRuntime}
        onClose={() => setNotificationModalRuntime(null)}
      />

      <CommonModalClient
        open={logoutModalOpen}
        title="로그아웃"
        confirmText="로그아웃"
        cancelText="취소"
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          void logoutWebSession().then((revoked) => {
            showToast(revoked ? "로그아웃 되었습니다." : "이 브라우저에서 로그아웃했습니다. 서버 세션은 종료하지 못했습니다.");
          });
        }}
      >
        <Text size="sm" color="muted">
          로그아웃 하시겠습니까?
        </Text>
      </CommonModalClient>
    </header>
  );
}
