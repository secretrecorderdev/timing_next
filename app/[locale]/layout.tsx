import type { Metadata } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";

import "@/app/globals.css";
import { LanguageProvider } from "@/shared/context/LanguageContext";
import { QueryProvider } from "@/shared/providers/QueryProvider";
import { TimingAntdProvider } from "@/shared/providers/TimingAntdProvider";
import { baseMetadata } from "@/shared/lib/metadata";
import NavBar from "@/shared/ui/layout/NavBar";
import AndroidBackNavigation from "@/shared/ui/layout/AndroidBackNavigation";
import AndroidNotificationControls from "@/shared/ui/layout/AndroidNotificationControls";
import GlobalLoading from "@/shared/ui/feedback/GlobalLoading";
import GlobalToast from "@/shared/ui/feedback/GlobalToast";
import GlobalNotification from "@/shared/ui/feedback/GlobalNotification";
import SignalInboxModal from "@/shared/ui/feedback/SignalInboxModal";
import { TimingTradeItemsBootstrap } from "@/shared/bootstrap/TimingTradeItemsBootstrap";
import GuestAccessBootstrap from "@/shared/bootstrap/GuestAccessBootstrap";
import WebAuthBootstrap from "@/shared/bootstrap/WebAuthBootstrap";
import { UiPreferencesBootstrap } from "@/shared/bootstrap/UiPreferencesBootstrap";
import TermsConsentGate from "@/domain/terms/components/TermsConsentGate";
import GoogleNicknameOffer from "@/domain/board/GoogleNicknameOffer";
import { themeColorCssVariables } from "@/shared/ui/themeTokens";

// import { TabItem } from "@/ui/components/HorizontalTab/HorizontalTab.types";
export const metadata: Metadata = { ...baseMetadata, manifest: "/timing.webmanifest" };

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <html lang={locale}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body
        style={themeColorCssVariables}
        className="mx-auto min-h-screen max-w-screen-lg overflow-x-hidden px-3 pb-20 antialiased sm:px-4 sm:pb-24"
      >
        <AntdRegistry>
          <TimingAntdProvider locale={locale}>
            <QueryProvider>
              <UiPreferencesBootstrap />
              <GlobalLoading />
              <GlobalToast />
              <LanguageProvider>
                <WebAuthBootstrap />
                <GuestAccessBootstrap />
                <AndroidBackNavigation />
                <TermsConsentGate locale={locale}>
                  <GoogleNicknameOffer locale={locale} />
                  <TimingTradeItemsBootstrap />
                  <GlobalNotification />
                  <SignalInboxModal />
                  <AndroidNotificationControls />
                  <NavBar />
                  {/* <HorizontalTab
                    tabs={tabs}
                  /> */}
                  {children}
                </TermsConsentGate>
              </LanguageProvider>
            </QueryProvider>
          </TimingAntdProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
