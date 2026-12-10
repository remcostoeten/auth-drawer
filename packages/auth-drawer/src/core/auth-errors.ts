import type { OAuthProvider } from "./types";

export type AuthErrorTarget = "email" | "password" | "confirmPassword" | "form" | "oauth";

export type AuthErrorCode =
  | "required"
  | "invalid_email"
  | "weak_password"
  | "password_mismatch"
  | "invalid_credentials"
  | "email_not_verified"
  | "email_taken"
  | "user_not_found"
  | "provider_unavailable"
  | "oauth_cancelled"
  | "popup_blocked"
  | "invalid_code"
  | "expired"
  | "account_disabled"
  | "access_denied"
  | "signup_disabled"
  | "account_exists_with_other_method"
  | "captcha_failed"
  | "password_compromised"
  | "rate_limited"
  | "network_error"
  | "server_error"
  | "unknown";

export type AuthUiError = {
  code: AuthErrorCode;
  message: string;
  target: AuthErrorTarget;
  provider?: OAuthProvider;
  retryable?: boolean;
  cause?: unknown;
};

export type AuthFieldErrors = Partial<
  Record<"email" | "password" | "confirmPassword", AuthUiError>
>;

export type AuthErrorState = {
  fields: AuthFieldErrors;
  form?: AuthUiError;
  oauth?: AuthUiError;
};

type ErrorLike = {
  code?: unknown;
  status?: unknown;
  message?: unknown;
  error?: unknown;
};

export const EMPTY_AUTH_ERRORS: AuthErrorState = {
  fields: {},
};

const AUTH_ERROR_COPY: Record<AuthErrorCode, string> = {
  required: "This field is required.",
  invalid_email: "Enter a valid email address.",
  weak_password: "Use at least 8 characters.",
  password_mismatch: "Passwords do not match.",
  invalid_credentials: "Email or password is incorrect.",
  email_not_verified: "Verify your email before signing in.",
  email_taken: "An account with this email already exists.",
  user_not_found: "No account exists for this email.",
  provider_unavailable: "This sign-in provider is unavailable.",
  oauth_cancelled: "Sign-in was cancelled.",
  popup_blocked: "Allow popups and try again.",
  invalid_code: "This code or link is not valid.",
  expired: "This code or link has expired. Request a new one.",
  account_disabled: "This account is disabled.",
  access_denied: "You do not have access. Ask the owner of this site.",
  signup_disabled: "Creating an account is not possible right now.",
  account_exists_with_other_method: "This email already uses another sign-in method.",
  captcha_failed: "The verification failed. Try again.",
  password_compromised: "This password appeared in a data breach. Choose another one.",
  rate_limited: "Too many attempts. Wait a moment and try again.",
  network_error: "Could not connect. Check your connection and try again.",
  server_error: "The auth service is unavailable. Try again shortly.",
  unknown: "Something went wrong. Try again.",
};

/**
 * @name createAuthError
 * @description Builds an `AuthUiError` for a code and target, filling in the default message for the code.
 *
 * @example
 * createAuthError("invalid_email", "email");
 */
export function createAuthError(
  code: AuthErrorCode,
  target: AuthErrorTarget,
  options: Partial<Omit<AuthUiError, "code" | "target">> = {},
): AuthUiError {
  return {
    code,
    target,
    message: options.message ?? AUTH_ERROR_COPY[code],
    provider: options.provider,
    retryable: options.retryable,
    cause: options.cause,
  };
}

/**
 * @name hasAuthErrors
 * @description Returns true when any field, form or OAuth error is set.
 *
 * @example
 * hasAuthErrors({ fields: {} }); // false
 */
export function hasAuthErrors(errors: AuthErrorState) {
  return Boolean(
    errors.form ||
    errors.oauth ||
    errors.fields.email ||
    errors.fields.password ||
    errors.fields.confirmPassword,
  );
}

/**
 * @name mergeAuthErrors
 * @description Combines error states, letting later states override earlier field, form and OAuth errors.
 *
 * @example
 * mergeAuthErrors(validation, errorFromAdapter);
 */
export function mergeAuthErrors(...items: Array<AuthErrorState | undefined>): AuthErrorState {
  return items.reduce<AuthErrorState>(
    (result, item) => {
      if (!item) return result;

      return {
        fields: {
          ...result.fields,
          ...item.fields,
        },
        form: item.form ?? result.form,
        oauth: item.oauth ?? result.oauth,
      };
    },
    { fields: {} },
  );
}

function asRecord(value: unknown): ErrorLike | null {
  return value && typeof value === "object" ? (value as ErrorLike) : null;
}

function readNestedError(value: unknown): ErrorLike | null {
  const record = asRecord(value);
  if (!record) return null;

  return asRecord(record.error) ?? record;
}

function readString(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

function readCode(value: ErrorLike | null) {
  return readString(value?.code)?.toLowerCase().split("-").join("_");
}

function readStatus(value: ErrorLike | null) {
  return typeof value?.status === "number" ? value.status : undefined;
}

function readMessage(error: unknown, value: ErrorLike | null) {
  if (typeof error === "string") return error;
  return readString(value?.message);
}

function inferCode(rawCode: string | undefined, message: string, status?: number) {
  const haystack = `${rawCode ?? ""} ${message}`.toLowerCase();

  if (status === 429 || haystack.includes("rate limit")) return "rate_limited";
  if (status && status >= 500) return "server_error";
  if (haystack.includes("network") || haystack.includes("fetch")) {
    return "network_error";
  }
  if (haystack.includes("cancel") || haystack.includes("closed")) {
    return "oauth_cancelled";
  }
  if (haystack.includes("popup")) return "popup_blocked";
  if (haystack.includes("email") && haystack.includes("verified")) {
    return "email_not_verified";
  }
  if (haystack.includes("already") || haystack.includes("exists") || haystack.includes("taken")) {
    return "email_taken";
  }
  if (haystack.includes("not found") || haystack.includes("no user")) {
    return "user_not_found";
  }
  if (
    haystack.includes("invalid_credentials") ||
    haystack.includes("invalid login") ||
    haystack.includes("invalid credential") ||
    haystack.includes("incorrect")
  ) {
    return "invalid_credentials";
  }
  if (haystack.includes("provider")) return "provider_unavailable";

  return "unknown";
}

function targetForCode(code: AuthErrorCode, provider?: OAuthProvider) {
  if (provider) return "oauth";

  if (code === "invalid_email" || code === "email_taken" || code === "user_not_found") {
    return "email";
  }

  if (code === "weak_password" || code === "password_compromised") return "password";

  return "form";
}

/**
 * @name localizeAuthError
 * @description Swaps a missing or built-in English message for the configured copy of its code.
 * A message an adapter wrote itself is kept.
 *
 * @example
 * localizeAuthError(createAuthError("invalid_credentials", "form"), NL_COPY.errors).message;
 */
export function localizeAuthError(
  error: AuthUiError,
  copy: Record<AuthErrorCode, string>,
): AuthUiError {
  if (error.message && error.message !== AUTH_ERROR_COPY[error.code]) return error;
  return { ...error, message: copy[error.code] ?? error.message };
}

/**
 * @name normalizeAuthError
 * @description Converts any thrown value or backend error payload into an `AuthUiError`.
 *
 * @example
 * normalizeAuthError(new TypeError("Failed to fetch"), { fallbackTarget: "form" }).code; // "network_error"
 */
export function normalizeAuthError(
  error: unknown,
  context: { provider?: OAuthProvider; fallbackTarget?: AuthErrorTarget } = {},
): AuthUiError {
  if (asRecord(error) && "code" in (error as Record<string, unknown>)) {
    const known = error as AuthUiError;
    if (known.message && known.target) return known;
  }

  const value = readNestedError(error);
  const rawCode = readCode(value);
  const status = readStatus(value);
  const message = readMessage(error, value) ?? "";
  const code = inferCode(rawCode, message, status);
  const target = context.fallbackTarget ?? targetForCode(code, context.provider);

  return createAuthError(code, target, {
    provider: context.provider,
    retryable: code === "network_error" || code === "server_error" || code === "rate_limited",
    cause: error,
  });
}
