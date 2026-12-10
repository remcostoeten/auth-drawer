import { describe, expect, it } from "vitest";
import {
  BETTER_AUTH_ERROR_MAP,
  mapBetterAuthError,
  resolveBetterAuthError,
  toSerializableAuthError,
} from "../../../src/core/adapters/better-auth-errors";

class APIError extends Error {
  constructor(
    public status: string,
    public statusCode: number,
    public body: { code: string; message: string },
  ) {
    super(body.message);
  }
}

describe("resolveBetterAuthError", () => {
  it.each([
    ["INVALID_EMAIL_OR_PASSWORD", "invalid_credentials", "form"],
    ["PASSWORD_TOO_SHORT", "weak_password", "password"],
    ["PASSWORD_TOO_LONG", "weak_password", "password"],
    ["INVALID_PASSWORD", "invalid_credentials", "password"],
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "email_taken", "email"],
    ["USER_EMAIL_NOT_FOUND", "user_not_found", "email"],
    ["PROVIDER_NOT_FOUND", "provider_unavailable", "oauth"],
  ] as const)("maps client error %s to %s on %s", (code, expected, target) => {
    expect(resolveBetterAuthError({ code, status: 400 })).toEqual({ code: expected, target });
  });

  it("reads the code from a server APIError body", () => {
    const error = new APIError("BAD_REQUEST", 400, {
      code: "PASSWORD_TOO_SHORT",
      message: "Password too short",
    });
    expect(resolveBetterAuthError(error)).toEqual({ code: "weak_password", target: "password" });
  });

  it("matches exact codes only, so INVALID_EMAIL_OR_PASSWORD never becomes invalid_email", () => {
    expect(resolveBetterAuthError({ code: "INVALID_EMAIL_OR_PASSWORD" }).code).toBe(
      "invalid_credentials",
    );
    expect(resolveBetterAuthError({ code: "INVALID_EMAIL" }).code).toBe("invalid_email");
  });

  it("falls back on the HTTP status for unknown codes", () => {
    expect(resolveBetterAuthError({ code: "SOMETHING_NEW", status: 429 }).code).toBe(
      "rate_limited",
    );
    expect(
      resolveBetterAuthError(new APIError("INTERNAL", 500, { code: "BOOM", message: "" })).code,
    ).toBe("server_error");
    expect(resolveBetterAuthError({ code: "SOMETHING_NEW", status: 400 }).code).toBe("unknown");
  });

  it("recognises a failed fetch as a network error", () => {
    expect(resolveBetterAuthError(new TypeError("Failed to fetch")).code).toBe("network_error");
  });

  it("lets overrides add plugin codes and replace defaults", () => {
    const overrides = {
      TWO_FACTOR_REQUIRED: { code: "unknown", target: "form" },
      INVALID_EMAIL_OR_PASSWORD: { code: "invalid_credentials", target: "password" },
    } as const;
    expect(resolveBetterAuthError({ code: "TWO_FACTOR_REQUIRED" }, overrides).target).toBe("form");
    expect(resolveBetterAuthError({ code: "INVALID_EMAIL_OR_PASSWORD" }, overrides).target).toBe(
      "password",
    );
  });

  it("resolves every default entry, also when the code arrives in lower case", () => {
    for (const [code, mapping] of Object.entries(BETTER_AUTH_ERROR_MAP)) {
      expect(resolveBetterAuthError({ code: code.toLowerCase() })).toEqual(mapping);
    }
  });
});

describe("mapBetterAuthError", () => {
  it("uses the drawer copy instead of Better Auth's English message", () => {
    const error = mapBetterAuthError({ code: "PASSWORD_TOO_SHORT", message: "Password too short" });
    expect(error.message).toBe("Use at least 8 characters.");
    expect(error.retryable).toBe(false);
  });

  it("marks rate limits as retryable", () => {
    expect(mapBetterAuthError({ status: 429 }).retryable).toBe(true);
  });
});

describe("toSerializableAuthError", () => {
  it("drops the cause so the error survives structured cloning", () => {
    const error = toSerializableAuthError(
      mapBetterAuthError(new APIError("BAD_REQUEST", 400, { code: "INVALID_EMAIL", message: "" })),
    );
    expect(error).toEqual({
      code: "invalid_email",
      target: "email",
      message: "Enter a valid email address.",
      retryable: false,
    });
    expect(structuredClone(error)).toEqual(error);
  });
});
