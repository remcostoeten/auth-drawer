import { createAuthError } from "./auth-errors";
import type { AuthErrorCode, AuthErrorTarget, AuthUiError } from "./auth-errors";

/**
 * @name createAdapterError
 * @description Builds an `AuthUiError` for adapter failures with the default message for the code.
 * The raw error is kept on `cause`; its own message is not shown, so `copy.errors` decides the text.
 *
 * @example
 * createAdapterError("invalid_credentials", "form", response);
 */
export function createAdapterError(
  code: AuthErrorCode,
  target: AuthErrorTarget,
  rawError?: unknown,
): AuthUiError {
  return createAuthError(code, target, {
    cause: rawError,
    retryable: code === "network_error" || code === "server_error" || code === "rate_limited",
  });
}
