import { STRAFE_API, STRAFE_WEB } from './platform';

export function getStrafeOAuthConfig() {
  return {
    clientId: process.env.NEXT_PUBLIC_STRAFE_CLIENT_ID ?? '2122580774258941952',
    clientSecret: process.env.STRAFE_CLIENT_SECRET ?? '',
    redirectUri:
      process.env.STRAFE_REDIRECT_URI ??
      `${process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'}/api/auth/callback`,
    authorizeUrl: `${STRAFE_WEB}/oauth2/authorize`,
    tokenUrl: `${STRAFE_API}/oauth2/token`,
    userUrl: `${STRAFE_API}/users/@me`,
    spacesUrl: `${STRAFE_API}/users/@me/spaces`,
  };
}
