import type { AuthToken, AuthUser } from "@/shared/types/authSession";

export interface GoogleLoginRequest {
  idToken: string;
}

export interface GoogleLoginResult {
  user: AuthUser;
  newUser: boolean;
  newConnection: boolean;
  token: AuthToken;
}

export interface GuestAccessLogRequest {
  deviceId: string;
  targetPath: string;
  appVersion?: string;
  platform?: string;
}

export type GuestPlatform = "WEB" | "ANDROID";

export interface GuestLoginRequest {
  deviceId: string;
  platform: GuestPlatform;
}
