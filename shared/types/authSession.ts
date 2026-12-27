export interface AuthUser {
  userId: number;
  userUuid: string;
  nickName: string;
  profileImageUrl: string | null;
  provider: string;
  emailVerified: boolean;
}

export interface AuthToken {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshTokenExpiresIn: number;
}

export interface AuthenticatedUserResponse {
  userId: number;
  userUuid: string;
  authType: string;
  provider: string;
  jti: string;
}

export interface GuestLoginResult {
  userId: number;
  userUuid: string;
}
