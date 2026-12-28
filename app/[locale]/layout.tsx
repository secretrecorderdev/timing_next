import type { Metadata } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { GoogleAnalytics } from "@next/third-parties/google";

import "@/app/globals.css";
import { LanguageProviderClient } from "@/shared/providers/LanguageProviderClient";
import { QueryProviderClient } from "@/shared/providers/QueryProviderClient";
import { TimingAntdProviderClient } from "@/shared/providers/TimingAntdProviderClient";
import { baseMetadata } from "@/shared/lib/metadata";
import NavBarClient from "@/app/[locale]/_layout/NavBarClient";
import AndroidBackNavigationClient from "@/app/[locale]/_layout/AndroidBackNavigationClient";
import AndroidNotificationControlsClient from "./_layout/AndroidNotificationControlsClient";
import GlobalLoadingClient from "@/shared/ui/feedback/GlobalLoadingClient";
import GlobalToastClient from "@/shared/ui/feedback/GlobalToastClient";
import GlobalNotificationClient from "@/shared/ui/feedback/GlobalNotificationClient";
import SignalInboxModalClient from "@/shared/ui/feedback/SignalInboxModalClient";
import { TimingTradeItemsBootstrapClient } from "@/domains/timing/ui/polling/TimingTradeItemsBootstrapClient";
import GuestAuthBootstrapClient from "@/domains/auth/ui/session/GuestAuthBootstrapClient";
import WebAuthBootstrapClient from "@/domains/auth/ui/session/WebAuthBootstrapClient";
import { UiPreferencesBootstrapClient } from "@/shared/bootstrap/UiPreferencesBootstrapClient";
import TermsConsentGateClient from "@/domains/terms/ui/consent/TermsConsentGateClient";
import GoogleNicknameOfferClient from "@/domains/board/ui/nickname/GoogleNicknameOfferClient";
import { themeColorCssVariables } from "@/shared/ui/themeTokens";

export const metadata: Metadata = { ...baseMetadata, manifest: "/timing.webmanifest" };

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const analyticsEnabled = process.env.NODE_ENV === "production" && gaId && /^G-[A-Z0-9]+$/.test(gaId);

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
          <TimingAntdProviderClient locale={locale}>
            <QueryProviderClient>
              <UiPreferencesBootstrapClient />
              <GlobalLoadingClient />
              <GlobalToastClient />
              <LanguageProviderClient>
                <WebAuthBootstrapClient />
                <GuestAuthBootstrapClient />
                <AndroidBackNavigationClient />
                <TermsConsentGateClient locale={locale}>
                  <GoogleNicknameOfferClient locale={locale} />
                  <TimingTradeItemsBootstrapClient />
                  <GlobalNotificationClient />
                  <SignalInboxModalClient />
                  <AndroidNotificationControlsClient />
                  <NavBarClient />
                  {/* <HorizontalTab
                    tabs={tabs}
                  /> */}
                  {children}
                </TermsConsentGateClient>
              </LanguageProviderClient>
            </QueryProviderClient>
          </TimingAntdProviderClient>
        </AntdRegistry>
        {analyticsEnabled ? <GoogleAnalytics gaId={gaId} /> : null}
      </body>
    </html>
  );
}
