import type {
  AuthAdapter,
  AuthResult,
  AuthSessionState,
  OAuthProvider,
  SessionSource,
} from "../types";
import {
  createErrorMapper,
  type ErrorMap,
  type ErrorMapper,
  type ErrorMapping,
} from "../error-map";
import { createSubscriptionSession } from "../session";

type SupabaseClientLike = {
  auth: {
    signInWithPassword: (input: {
      email: string;
      password: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
    signUp: (input: {
      email: string;
      password: string;
      options?: {
        data?: Record<string, unknown>;
        emailRedirectTo?: string;
      };
    }) => Promise<{ data?: unknown; error?: unknown }>;
    signOut: () => Promise<{ error?: unknown }>;
    resetPasswordForEmail: (
      email: string,
      options?: { redirectTo?: string },
    ) => Promise<{ data?: unknown; error?: unknown }>;
    updateUser: (input: { password: string }) => Promise<{ data?: unknown; error?: unknown }>;
    signInWithOAuth: (input: {
      provider: string;
      options?: { redirectTo?: string };
    }) => Promise<{ data?: unknown; error?: unknown }>;
    signInWithOtp?: (input: {
      email: string;
      options?: { emailRedirectTo?: string };
    }) => Promise<{ data?: unknown; error?: unknown }>;
    getSession: () => Promise<{ data: { session: any | null }; error?: unknown }>;
    onAuthStateChange: (callback: (event: string, session: any | null) => void) => {
      data: { subscription: { unsubscribe: () => void } };
    };
  };
};

export interface SupabaseAdapterOptions<TClient = unknown> {
  supabase: TClient;
  redirectTo?: string;
  providers?: OAuthProvider[];
  requireName?: boolean;
  /** Extra or replacement error mappings, keyed by backend error code. */
  errorMap?: ErrorMap;
  passwordResetRedirectTo?: string;
}

/**
 * @name SUPABASE_ERROR_MAP
 * @description Supabase Auth error codes mapped to drawer errors.
 *
 * @example
 * const { code, target } = SUPABASE_ERROR_MAP.weak_password;
 */
export const SUPABASE_ERROR_MAP = {
  invalid_credentials: { code: "invalid_credentials", target: "form" },
  email_exists: { code: "email_taken", target: "email" },
  user_already_exists: { code: "email_taken", target: "email" },
  identity_already_exists: { code: "account_exists_with_other_method", target: "oauth" },
  weak_password: { code: "weak_password", target: "password" },
  same_password: { code: "weak_password", target: "password" },
  email_address_invalid: { code: "invalid_email", target: "email" },
  email_not_confirmed: { code: "email_not_verified", target: "form" },
  user_not_found: { code: "user_not_found", target: "email" },
  user_banned: { code: "account_disabled", target: "form" },
  signup_disabled: { code: "signup_disabled", target: "form" },
  email_provider_disabled: { code: "signup_disabled", target: "form" },
  provider_disabled: { code: "provider_unavailable", target: "oauth" },
  oauth_provider_not_supported: { code: "provider_unavailable", target: "oauth" },
  anonymous_provider_disabled: { code: "provider_unavailable", target: "form" },
  otp_expired: { code: "expired", target: "form" },
  flow_state_expired: { code: "expired", target: "form" },
  flow_state_not_found: { code: "expired", target: "form" },
  session_expired: { code: "expired", target: "form" },
  session_not_found: { code: "expired", target: "form" },
  mfa_challenge_expired: { code: "expired", target: "form" },
  mfa_verification_failed: { code: "invalid_code", target: "form" },
  bad_code_verifier: { code: "invalid_code", target: "form" },
  captcha_failed: { code: "captcha_failed", target: "form" },
  over_request_rate_limit: { code: "rate_limited", target: "form" },
  over_email_send_rate_limit: { code: "rate_limited", target: "form" },
  over_sms_send_rate_limit: { code: "rate_limited", target: "form" },
  request_timeout: { code: "network_error", target: "form" },
  email_address_not_authorized: { code: "server_error", target: "form" },
  unexpected_failure: { code: "server_error", target: "form" },
} as const satisfies Record<string, ErrorMapping>;

const SUPABASE_MESSAGE_CODES: Record<string, string> = {
  "invalid login credentials": "invalid_credentials",
  "user already registered": "user_already_exists",
  "email not confirmed": "email_not_confirmed",
  "email rate limit exceeded": "over_email_send_rate_limit",
};

function readSupabaseCode(error: unknown) {
  if (error === null || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code.toLowerCase();
  if ("message" in error && typeof error.message === "string") {
    return SUPABASE_MESSAGE_CODES[error.message.toLowerCase()];
  }
  return undefined;
}

/**
 * @name mapSupabaseError
 * @description Converts a Supabase Auth error into an `AuthUiError`. Reads `error.code`, and for older
 * GoTrue versions without codes, a few known messages.
 *
 * @example
 * mapSupabaseError({ code: "weak_password", status: 422 }).target;
 */
export const mapSupabaseError: ErrorMapper = createErrorMapper({
  defaults: SUPABASE_ERROR_MAP,
  readCode: readSupabaseCode,
});

function mapSession(session: any): AuthSessionState {
  return {
    user: {
      id: session.user.id,
      email: session.user.email ?? "",
      name: session.user.user_metadata?.name,
      image: session.user.user_metadata?.avatar_url,
    },
    session,
  };
}

function resultWith(errorMap: ErrorMap | undefined) {
  return function result(data: unknown, error: unknown): AuthResult {
    if (error) return { success: false, error: mapSupabaseError(error, errorMap) };
    return { success: true, data };
  };
}

function createSupabaseSession(auth: SupabaseClientLike["auth"]): SessionSource {
  return createSubscriptionSession(
    () => ({ data: null, isPending: true, error: null }),
    (set) => {
      auth.getSession().then(({ data, error }) => {
        set({
          data: data.session ? mapSession(data.session) : null,
          isPending: false,
          ...(error ? { error } : {}),
        });
      });

      const { data } = auth.onAuthStateChange((_event, session) => {
        set({ data: session ? mapSession(session) : null, isPending: false });
      });

      return () => data.subscription.unsubscribe();
    },
  );
}

/**
 * @name createSupabaseAdapter
 * @description Builds an adapter for a Supabase client. The `session` source reads `getSession()` and
 * follows `onAuthStateChange`.
 *
 * @example
 * const adapter = createSupabaseAdapter({ supabase });
 */
export function createSupabaseAdapter(options: SupabaseAdapterOptions): AuthAdapter {
  const {
    supabase,
    redirectTo = typeof window !== "undefined" ? window.location.origin : "",
    passwordResetRedirectTo,
  } = options;
  const auth = (supabase as SupabaseClientLike).auth;
  const result = resultWith(options.errorMap);

  return {
    id: "supabase",
    providers: options.providers ?? ["github", "google"],
    requiresName: options.requireName,
    async signIn(input) {
      const response = await auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      return result(response.data, response.error);
    },
    async signUp(input) {
      const response = await auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: { name: input.name }, emailRedirectTo: redirectTo },
      });
      return result(response.data, response.error);
    },
    async signOut() {
      const response = await auth.signOut();
      return result(null, response.error);
    },
    async requestPasswordReset(email) {
      const response = await auth.resetPasswordForEmail(email, {
        redirectTo: passwordResetRedirectTo ?? `${window.location.origin}/reset-password`,
      });
      return result(response.data, response.error);
    },
    async resetPassword({ newPassword }) {
      const response = await auth.updateUser({ password: newPassword });
      return result(response.data, response.error);
    },
    async signInWithOAuth(provider) {
      const response = await auth.signInWithOAuth({ provider, options: { redirectTo } });
      return result(response.data, response.error);
    },
    session: createSupabaseSession(auth),
    features: auth.signInWithOtp
      ? {
          magicLink: {
            signIn: async (email) => {
              const response = await auth.signInWithOtp?.({
                email,
                options: { emailRedirectTo: redirectTo },
              });
              return result(response?.data, response?.error);
            },
          },
        }
      : undefined,
    normalizeError: (error) => mapSupabaseError(error, options.errorMap),
  };
}
