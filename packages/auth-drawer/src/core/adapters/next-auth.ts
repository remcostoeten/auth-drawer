import type { AuthAdapter, AuthResult, AuthSessionState, OAuthProvider } from "../types";
import {
  createErrorMapper,
  type ErrorMap,
  type ErrorMapper,
  type ErrorMapping,
} from "../error-map";
import { STATIC_SESSION } from "../session";

type NextAuthSignIn = (
  provider: string,
  options?: Record<string, unknown>,
) => Promise<{ error?: string | null; ok?: boolean; url?: string | null } | undefined>;

type NextAuthClient = {
  signIn: NextAuthSignIn;
  signOut?: (options?: Record<string, unknown>) => Promise<unknown>;
  useSession?: () => { data?: any; status?: "loading" | "authenticated" | "unauthenticated" };
};

export interface NextAuthAdapterOptions {
  client: NextAuthClient;
  callbackURL?: string;
  providers?: OAuthProvider[];
  requireName?: boolean;
  /** Extra or replacement error mappings, keyed by backend error code. */
  errorMap?: ErrorMap;
}

/**
 * @name NEXT_AUTH_ERROR_MAP
 * @description Auth.js / NextAuth error types, as returned in `signIn().error` or the `?error=` query,
 * mapped to drawer errors.
 *
 * @example
 * const { code, target } = NEXT_AUTH_ERROR_MAP.OAuthAccountNotLinked;
 */
export const NEXT_AUTH_ERROR_MAP = {
  CredentialsSignin: { code: "invalid_credentials", target: "form" },
  AccessDenied: { code: "access_denied", target: "form" },
  Verification: { code: "expired", target: "form" },
  OAuthAccountNotLinked: { code: "account_exists_with_other_method", target: "oauth" },
  AccountNotLinked: { code: "account_exists_with_other_method", target: "oauth" },
  OAuthSignin: { code: "provider_unavailable", target: "oauth" },
  OAuthSignInError: { code: "provider_unavailable", target: "oauth" },
  OAuthCallback: { code: "provider_unavailable", target: "oauth" },
  OAuthCallbackError: { code: "provider_unavailable", target: "oauth" },
  OAuthCreateAccount: { code: "provider_unavailable", target: "oauth" },
  OAuthProfileParseError: { code: "provider_unavailable", target: "oauth" },
  Callback: { code: "provider_unavailable", target: "oauth" },
  CallbackRouteError: { code: "server_error", target: "form" },
  EmailSignin: { code: "server_error", target: "form" },
  EmailSignInError: { code: "server_error", target: "form" },
  EmailCreateAccount: { code: "server_error", target: "form" },
  SessionRequired: { code: "expired", target: "form" },
  Configuration: { code: "server_error", target: "form" },
  MissingCSRF: { code: "server_error", target: "form" },
  InvalidCallbackUrl: { code: "server_error", target: "form" },
  InvalidCheck: { code: "expired", target: "form" },
  UnknownAction: { code: "server_error", target: "form" },
  UntrustedHost: { code: "server_error", target: "form" },
} as const satisfies Record<string, ErrorMapping>;

function readNextAuthCode(error: unknown) {
  if (typeof error === "string") return error;
  if (error === null || typeof error !== "object") return undefined;
  if ("type" in error && typeof error.type === "string") return error.type;
  if ("message" in error && typeof error.message === "string") return error.message;
  return undefined;
}

/**
 * @name mapNextAuthError
 * @description Converts an Auth.js / NextAuth error string, error object or `AuthError` into an
 * `AuthUiError`.
 *
 * @example
 * mapNextAuthError("OAuthAccountNotLinked").code;
 */
export const mapNextAuthError: ErrorMapper = createErrorMapper({
  defaults: NEXT_AUTH_ERROR_MAP,
  readCode: readNextAuthCode,
});

/**
 * @name mapNextAuthSession
 * @description Maps a NextAuth session to the neutral session state. Shared with the React wrapper, which
 * feeds it the data returned by `client.useSession()`.
 *
 * @example
 * mapNextAuthSession(session.data)?.user?.email;
 */
export function mapNextAuthSession(session: any): AuthSessionState | null {
  if (!session?.user) return null;
  return {
    user: {
      id: session.user.id ?? session.user.email ?? "next-auth-user",
      email: session.user.email ?? "",
      name: session.user.name,
      image: session.user.image,
    },
    session,
  };
}

/**
 * @name createNextAuthAdapter
 * @description Builds an adapter for a NextAuth client. NextAuth exposes its session through a
 * framework hook (`client.useSession`), so the core `session` is a static signed-out source and the
 * renderer package is responsible for reading the hook.
 *
 * @example
 * const adapter = createNextAuthAdapter({ client: { signIn, signOut, useSession } });
 */
export function createNextAuthAdapter(options: NextAuthAdapterOptions): AuthAdapter {
  const mapError = (error: unknown) => mapNextAuthError(error, options.errorMap);
  const { client, callbackURL = "/", providers = ["github", "google"] } = options;

  return {
    id: "next-auth",
    providers,
    requiresName: options.requireName,
    async signIn(input) {
      const response = await client.signIn("credentials", {
        redirect: false,
        email: input.email,
        password: input.password,
        callbackUrl: callbackURL,
      });
      if (!response) return { success: false, error: mapError("No response received.") };
      if (response.error) return { success: false, error: mapError(response.error) };
      return { success: true, data: response };
    },
    async signOut() {
      await client.signOut?.({ redirect: false });
      return { success: true };
    },
    async signInWithOAuth(provider) {
      const response = await client.signIn(provider, { callbackUrl: callbackURL });
      if (response?.error) return { success: false, error: mapError(response.error) };
      return new Promise<AuthResult>(() => undefined);
    },
    session: STATIC_SESSION,
    normalizeError: mapError,
  };
}
