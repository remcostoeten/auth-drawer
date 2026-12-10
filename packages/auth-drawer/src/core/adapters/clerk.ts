import type { AuthAdapter, AuthSessionState, OAuthProvider } from "../types";
import {
  createErrorMapper,
  type ErrorMap,
  type ErrorMapper,
  type ErrorMapping,
} from "../error-map";
import { STATIC_SESSION } from "../session";

type ClerkClient = {
  signIn?: {
    create?: (input: { identifier: string; password: string }) => Promise<any>;
    authenticateWithRedirect?: (input: {
      strategy: string;
      redirectUrl: string;
      redirectUrlComplete: string;
    }) => Promise<unknown>;
  };
  signUp?: {
    create?: (input: {
      emailAddress: string;
      password: string;
      firstName?: string;
    }) => Promise<any>;
  };
  signOut?: () => Promise<unknown>;
  useUser?: () => { user?: any; isLoaded?: boolean };
};

export interface ClerkAdapterOptions<TClient = unknown> {
  client: TClient;
  callbackURL?: string;
  providers?: OAuthProvider[];
  requireName?: boolean;
  /** Extra or replacement error mappings, keyed by backend error code. */
  errorMap?: ErrorMap;
}

/**
 * @name CLERK_ERROR_MAP
 * @description Clerk API error codes mapped to drawer errors.
 *
 * @example
 * const { code, target } = CLERK_ERROR_MAP.form_password_pwned;
 */
export const CLERK_ERROR_MAP = {
  form_password_incorrect: { code: "invalid_credentials", target: "form" },
  form_identifier_not_found: { code: "user_not_found", target: "email" },
  form_identifier_exists: { code: "email_taken", target: "email" },
  form_password_pwned: { code: "password_compromised", target: "password" },
  form_password_length_too_short: { code: "weak_password", target: "password" },
  form_password_length_too_long: { code: "weak_password", target: "password" },
  form_password_size_in_bytes_exceeded: { code: "weak_password", target: "password" },
  form_password_not_strong_enough: { code: "weak_password", target: "password" },
  form_password_validation_failed: { code: "weak_password", target: "password" },
  form_param_format_invalid: { code: "invalid_email", target: "email" },
  form_email_address_blocked: { code: "invalid_email", target: "email" },
  form_param_missing: { code: "required", target: "form" },
  form_param_nil: { code: "required", target: "form" },
  form_code_incorrect: { code: "invalid_code", target: "form" },
  verification_failed: { code: "invalid_code", target: "form" },
  verification_expired: { code: "expired", target: "form" },
  session_token_expired: { code: "expired", target: "form" },
  user_locked: { code: "account_disabled", target: "form" },
  user_banned: { code: "account_disabled", target: "form" },
  not_allowed_access: { code: "access_denied", target: "form" },
  sign_up_restricted: { code: "signup_disabled", target: "form" },
  sign_up_mode_restricted: { code: "signup_disabled", target: "form" },
  strategy_for_user_invalid: { code: "account_exists_with_other_method", target: "form" },
  external_account_exists: { code: "account_exists_with_other_method", target: "oauth" },
  identification_belongs_to_different_user: {
    code: "account_exists_with_other_method",
    target: "oauth",
  },
  oauth_access_denied: { code: "oauth_cancelled", target: "oauth" },
  external_account_not_found: { code: "user_not_found", target: "oauth" },
  captcha_invalid: { code: "captcha_failed", target: "form" },
  captcha_missing_token: { code: "captcha_failed", target: "form" },
  too_many_requests: { code: "rate_limited", target: "form" },
  rate_limit_exceeded: { code: "rate_limited", target: "form" },
  internal_clerk_error: { code: "server_error", target: "form" },
} as const satisfies Record<string, ErrorMapping>;

function readClerkCode(error: unknown) {
  if (error === null || typeof error !== "object") return undefined;
  if ("errors" in error && Array.isArray(error.errors)) {
    const first: unknown = error.errors[0];
    if (
      first !== null &&
      typeof first === "object" &&
      "code" in first &&
      typeof first.code === "string"
    ) {
      return first.code.toLowerCase();
    }
  }
  if ("code" in error && typeof error.code === "string") return error.code.toLowerCase();
  return undefined;
}

/**
 * @name mapClerkError
 * @description Converts a Clerk error (`{ errors: [{ code }] }`) into an `AuthUiError`.
 *
 * @example
 * mapClerkError({ errors: [{ code: "form_password_pwned" }] }).code;
 */
export const mapClerkError: ErrorMapper = createErrorMapper({
  defaults: CLERK_ERROR_MAP,
  readCode: readClerkCode,
});

/**
 * @name mapClerkUser
 * @description Maps a Clerk user to the neutral session state. Shared with the React wrapper, which feeds
 * it the user returned by `clerk.useUser()`.
 *
 * @example
 * mapClerkUser(user)?.user?.email;
 */
export function mapClerkUser(user: any): AuthSessionState | null {
  if (!user) return null;
  return {
    user: {
      id: user.id,
      email: user.primaryEmailAddress?.emailAddress ?? user.email ?? "",
      name: user.fullName ?? user.firstName,
      image: user.imageUrl,
    },
    session: user,
  };
}

/**
 * @name createClerkAdapter
 * @description Builds an adapter for a Clerk client. Clerk exposes its session through a framework
 * hook (`clerk.useUser`), so the core `session` is a static signed-out source and the renderer
 * package is responsible for reading the hook.
 *
 * @example
 * const adapter = createClerkAdapter({ client: clerk, providers: ["google"] });
 */
export function createClerkAdapter(options: ClerkAdapterOptions): AuthAdapter {
  const mapError = (error: unknown) => mapClerkError(error, options.errorMap);
  const { client, callbackURL = "/", providers = ["github", "google"] } = options;
  const clerk = client as ClerkClient;

  return {
    id: "clerk",
    providers,
    requiresName: options.requireName,
    async signIn(input) {
      try {
        const data = await clerk.signIn?.create?.({
          identifier: input.email,
          password: input.password,
        });
        return { success: true, data };
      } catch (error) {
        return { success: false, error: mapError(error) };
      }
    },
    async signUp(input) {
      try {
        const data = await clerk.signUp?.create?.({
          emailAddress: input.email,
          password: input.password,
          firstName: input.name,
        });
        return { success: true, data };
      } catch (error) {
        return { success: false, error: mapError(error) };
      }
    },
    async signOut() {
      await clerk.signOut?.();
      return { success: true };
    },
    async signInWithOAuth(provider) {
      try {
        await clerk.signIn?.authenticateWithRedirect?.({
          strategy: `oauth_${provider}`,
          redirectUrl: callbackURL,
          redirectUrlComplete: callbackURL,
        });
        return new Promise(() => undefined);
      } catch (error) {
        return { success: false, error: mapError(error) };
      }
    },
    session: STATIC_SESSION,
    normalizeError: mapError,
  };
}
