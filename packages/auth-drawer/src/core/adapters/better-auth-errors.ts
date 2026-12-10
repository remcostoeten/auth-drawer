import type { AuthUiError } from "../auth-errors";
import { createErrorMapper, type ErrorMap, type ErrorMapping } from "../error-map";

export type BetterAuthErrorMapping = ErrorMapping;
export type BetterAuthErrorMap = ErrorMap;

/**
 * @name BETTER_AUTH_ERROR_MAP
 * @description Better Auth error codes from core, the official plugins (two factor, email OTP, phone
 * number, magic link, admin, anonymous, username, captcha, Have I Been Pwned, OAuth popup, passkey)
 * and OAuth callback `?error=` values, mapped to drawer errors. Keys are upper case.
 *
 * @example
 * const { code, target } = BETTER_AUTH_ERROR_MAP.PASSWORD_TOO_SHORT;
 */
export const BETTER_AUTH_ERROR_MAP = {
  INVALID_EMAIL_OR_PASSWORD: { code: "invalid_credentials", target: "form" },
  INVALID_PASSWORD: { code: "invalid_credentials", target: "password" },
  CREDENTIAL_ACCOUNT_NOT_FOUND: { code: "invalid_credentials", target: "form" },
  INVALID_USERNAME_OR_PASSWORD: { code: "invalid_credentials", target: "form" },
  INVALID_PHONE_NUMBER_OR_PASSWORD: { code: "invalid_credentials", target: "form" },
  INVALID_EMAIL: { code: "invalid_email", target: "email" },
  INVALID_EMAIL_FORMAT: { code: "invalid_email", target: "email" },
  MISSING_FIELD: { code: "required", target: "form" },
  USER_ALREADY_EXISTS: { code: "email_taken", target: "email" },
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: { code: "email_taken", target: "email" },
  SOCIAL_ACCOUNT_ALREADY_LINKED: { code: "account_exists_with_other_method", target: "oauth" },
  LINKED_ACCOUNT_ALREADY_EXISTS: { code: "account_exists_with_other_method", target: "oauth" },
  ACCOUNT_ALREADY_LINKED_TO_DIFFERENT_USER: {
    code: "account_exists_with_other_method",
    target: "oauth",
  },
  UNABLE_TO_LINK_ACCOUNT: { code: "account_exists_with_other_method", target: "oauth" },
  EMAIL_DOES_NOT_MATCH: { code: "account_exists_with_other_method", target: "oauth" },
  PASSWORD_TOO_SHORT: { code: "weak_password", target: "password" },
  PASSWORD_TOO_LONG: { code: "weak_password", target: "password" },
  PASSWORD_COMPROMISED: { code: "password_compromised", target: "password" },
  EMAIL_NOT_VERIFIED: { code: "email_not_verified", target: "form" },
  USER_NOT_FOUND: { code: "user_not_found", target: "email" },
  USER_EMAIL_NOT_FOUND: { code: "user_not_found", target: "email" },
  ACCOUNT_NOT_FOUND: { code: "user_not_found", target: "form" },
  PASSKEY_NOT_FOUND: { code: "user_not_found", target: "form" },
  BANNED_USER: { code: "account_disabled", target: "form" },
  SIGNUP_DISABLED: { code: "signup_disabled", target: "form" },
  NEW_USER_SIGNUP_DISABLED: { code: "signup_disabled", target: "form" },
  ACCESS_DENIED: { code: "oauth_cancelled", target: "oauth" },
  AUTH_CANCELLED: { code: "oauth_cancelled", target: "form" },
  POPUP_CLOSED: { code: "oauth_cancelled", target: "oauth" },
  POPUP_TIMEOUT: { code: "oauth_cancelled", target: "oauth" },
  POPUP_BLOCKED: { code: "popup_blocked", target: "oauth" },
  POPUP_SIGN_IN_FAILED: { code: "provider_unavailable", target: "oauth" },
  PROVIDER_NOT_FOUND: { code: "provider_unavailable", target: "oauth" },
  OAUTH_PROVIDER_NOT_FOUND: { code: "provider_unavailable", target: "oauth" },
  ID_TOKEN_NOT_SUPPORTED: { code: "provider_unavailable", target: "oauth" },
  UNABLE_TO_GET_USER_INFO: { code: "provider_unavailable", target: "oauth" },
  EMAIL_NOT_FOUND: { code: "provider_unavailable", target: "oauth" },
  NO_CODE: { code: "provider_unavailable", target: "oauth" },
  STATE_MISMATCH: { code: "expired", target: "oauth" },
  INVALID_CODE: { code: "invalid_code", target: "form" },
  INVALID_OTP: { code: "invalid_code", target: "form" },
  INVALID_BACKUP_CODE: { code: "invalid_code", target: "form" },
  INVALID_TOKEN: { code: "invalid_code", target: "form" },
  AUTHENTICATION_FAILED: { code: "invalid_credentials", target: "form" },
  OTP_EXPIRED: { code: "expired", target: "form" },
  OTP_HAS_EXPIRED: { code: "expired", target: "form" },
  OTP_NOT_FOUND: { code: "expired", target: "form" },
  TOKEN_EXPIRED: { code: "expired", target: "form" },
  EXPIRED_TOKEN: { code: "expired", target: "form" },
  SESSION_EXPIRED: { code: "expired", target: "form" },
  CHALLENGE_NOT_FOUND: { code: "expired", target: "form" },
  INVALID_TWO_FACTOR_COOKIE: { code: "expired", target: "form" },
  TOO_MANY_REQUESTS: { code: "rate_limited", target: "form" },
  TOO_MANY_ATTEMPTS: { code: "rate_limited", target: "form" },
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: { code: "rate_limited", target: "form" },
  ACCOUNT_TEMPORARILY_LOCKED: { code: "rate_limited", target: "form" },
  ATTEMPTS_EXCEEDED: { code: "rate_limited", target: "form" },
  VERIFICATION_FAILED: { code: "captcha_failed", target: "form" },
  MISSING_RESPONSE: { code: "captcha_failed", target: "form" },
  FAILED_TO_CREATE_USER: { code: "server_error", target: "form" },
  FAILED_TO_CREATE_SESSION: { code: "server_error", target: "form" },
  FAILED_TO_GET_SESSION: { code: "server_error", target: "form" },
  FAILED_TO_UPDATE_USER: { code: "server_error", target: "form" },
  FAILED_TO_CREATE_VERIFICATION: { code: "server_error", target: "form" },
  FAILED_TO_GET_USER_INFO: { code: "server_error", target: "form" },
  COULD_NOT_CREATE_SESSION: { code: "server_error", target: "form" },
  UNABLE_TO_CREATE_SESSION: { code: "server_error", target: "form" },
  VERIFICATION_EMAIL_NOT_ENABLED: { code: "server_error", target: "form" },
  SERVICE_UNAVAILABLE: { code: "server_error", target: "form" },
  MISSING_SECRET_KEY: { code: "server_error", target: "form" },
  ORIGIN_NOT_CONFIGURED: { code: "server_error", target: "form" },
  INVALID_ORIGIN: { code: "server_error", target: "form" },
  MISSING_OR_NULL_ORIGIN: { code: "server_error", target: "form" },
  CROSS_SITE_NAVIGATION_LOGIN_BLOCKED: { code: "server_error", target: "form" },
  INVALID_CALLBACK_URL: { code: "server_error", target: "form" },
  INVALID_REDIRECT_URL: { code: "server_error", target: "form" },
  INVALID_NEW_USER_CALLBACK_URL: { code: "server_error", target: "form" },
  INVALID_ERROR_CALLBACK_URL: { code: "server_error", target: "form" },
  CALLBACK_URL_REQUIRED: { code: "server_error", target: "form" },
  NO_CALLBACK_URL: { code: "server_error", target: "form" },
  INVALID_OAUTH_CONFIGURATION: { code: "server_error", target: "form" },
  TOKEN_URL_NOT_FOUND: { code: "server_error", target: "form" },
  ISSUER_MISSING: { code: "server_error", target: "form" },
  ISSUER_MISMATCH: { code: "server_error", target: "form" },
  INTERNAL_SERVER_ERROR: { code: "server_error", target: "form" },
} as const satisfies Record<string, ErrorMapping>;

const DEFAULTS: ErrorMap = BETTER_AUTH_ERROR_MAP;

function codeOf(value: unknown) {
  if (value === null || typeof value !== "object" || !("code" in value)) return undefined;
  return typeof value.code === "string" ? value.code : undefined;
}

function readBetterAuthCode(error: unknown) {
  if (error === null || typeof error !== "object") return undefined;
  const body = "body" in error ? error.body : undefined;
  const nested = "error" in error ? error.error : undefined;
  return (codeOf(body) ?? codeOf(nested) ?? codeOf(error))?.toUpperCase();
}

const mapper = createErrorMapper({ defaults: DEFAULTS, readCode: readBetterAuthCode });

/**
 * @name resolveBetterAuthError
 * @description Finds the drawer error code and target for a Better Auth error. Reads client errors
 * (`{ code, status }`), server `APIError`s (`{ body: { code }, statusCode }`) and OAuth callback
 * codes such as `"signup_disabled"`. Entries in `overrides` win over the defaults.
 *
 * @example
 * const { code, target } = resolveBetterAuthError({ code: "PASSWORD_TOO_SHORT", status: 400 });
 */
export function resolveBetterAuthError(error: unknown, overrides: ErrorMap = {}): ErrorMapping {
  const { code, target } = mapBetterAuthError(error, overrides);
  return { code, target };
}

/**
 * @name mapBetterAuthError
 * @description Converts a Better Auth error into an `AuthUiError` for the drawer. The message is the
 * default copy for the code; the drawer shows `copy.errors[code]`, so translations apply.
 *
 * @example
 * const uiError = mapBetterAuthError(error, { ORG_LIMIT_REACHED: { code: "access_denied", target: "form" } });
 */
export function mapBetterAuthError(error: unknown, overrides: ErrorMap = {}): AuthUiError {
  if (typeof error === "string") return mapper({ code: error }, overrides);
  return mapper(error, overrides);
}

/**
 * @name toSerializableAuthError
 * @description Drops `cause` from an `AuthUiError` so it can cross a server action or JSON boundary.
 *
 * @example
 * return { success: false, error: toSerializableAuthError(mapBetterAuthError(error)) };
 */
export function toSerializableAuthError(error: AuthUiError): AuthUiError {
  const serializable: AuthUiError = {
    code: error.code,
    target: error.target,
    message: error.message,
  };
  if (error.provider) serializable.provider = error.provider;
  if (error.retryable !== undefined) serializable.retryable = error.retryable;
  return serializable;
}
