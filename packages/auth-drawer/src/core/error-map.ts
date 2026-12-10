import {
  createAuthError,
  type AuthErrorCode,
  type AuthErrorTarget,
  type AuthUiError,
} from "./auth-errors";

export type ErrorMapping = {
  code: AuthErrorCode;
  target: AuthErrorTarget;
};

export type ErrorMap = Partial<Record<string, ErrorMapping>>;

export type ErrorMapper = (error: unknown, overrides?: ErrorMap) => AuthUiError;

type ErrorMapperOptions = {
  defaults: ErrorMap;
  readCode: (error: unknown) => string | undefined;
  readStatus?: (error: unknown) => number | undefined;
};

const RETRYABLE: ReadonlySet<AuthErrorCode> = new Set([
  "network_error",
  "server_error",
  "rate_limited",
]);

function readName(error: unknown) {
  if (error === null || typeof error !== "object" || !("name" in error)) return undefined;
  return typeof error.name === "string" ? error.name : undefined;
}

function readMessage(error: unknown) {
  if (typeof error === "string") return error;
  if (error === null || typeof error !== "object" || !("message" in error)) return undefined;
  return typeof error.message === "string" ? error.message : undefined;
}

function isNetworkFailure(error: unknown) {
  const name = readName(error);
  // Matches the TypeError text browsers and Node use for a fetch that never reached the server.
  return name === "TypeError" && /fetch|network|load failed/i.test(readMessage(error) ?? "");
}

/**
 * @name readHttpStatus
 * @description Reads an HTTP status from `statusCode` or a numeric `status` on an error object.
 *
 * @example
 * readHttpStatus({ status: 429 });
 */
export function readHttpStatus(error: unknown) {
  if (error === null || typeof error !== "object") return undefined;
  if ("statusCode" in error && typeof error.statusCode === "number") return error.statusCode;
  if ("status" in error && typeof error.status === "number") return error.status;
  return undefined;
}

/**
 * @name resolveErrorMapping
 * @description Looks a backend code up in the overrides, then in the defaults, and otherwise falls
 * back on the HTTP status: 429 is `rate_limited`, 5xx is `server_error`, a failed fetch is
 * `network_error` and anything else is `unknown`.
 *
 * @example
 * const { code, target } = resolveErrorMapping("PASSWORD_TOO_SHORT", 400, BETTER_AUTH_ERROR_MAP);
 */
export function resolveErrorMapping(
  code: string | undefined,
  status: number | undefined,
  defaults: ErrorMap,
  overrides: ErrorMap = {},
  networkFailure = false,
): ErrorMapping {
  const mapped = code === undefined ? undefined : (overrides[code] ?? defaults[code]);
  if (mapped) return mapped;
  if (status === 429) return { code: "rate_limited", target: "form" };
  if (status !== undefined && status >= 500) return { code: "server_error", target: "form" };
  if (networkFailure) return { code: "network_error", target: "form" };
  return { code: "unknown", target: "form" };
}

/**
 * @name createErrorMapper
 * @description Builds a mapper from backend errors to `AuthUiError`s around an exact code table.
 * The message is always the default copy for the code, so `copy.errors` decides the text and a
 * backend's own wording never reaches the form. The raw error stays on `cause`.
 *
 * @example
 * const mapAcmeError = createErrorMapper({ defaults: ACME_ERROR_MAP, readCode: (error) => readAcmeCode(error) });
 * mapAcmeError(error, { ACCOUNT_FROZEN: { code: "account_disabled", target: "form" } });
 */
export function createErrorMapper(options: ErrorMapperOptions): ErrorMapper {
  const readStatus = options.readStatus ?? readHttpStatus;
  return (error, overrides) => {
    const { code, target } = resolveErrorMapping(
      options.readCode(error),
      readStatus(error),
      options.defaults,
      overrides,
      isNetworkFailure(error),
    );
    return createAuthError(code, target, { cause: error, retryable: RETRYABLE.has(code) });
  };
}
