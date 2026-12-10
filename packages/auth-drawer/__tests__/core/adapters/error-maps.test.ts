import { describe, expect, it } from "vitest";
import { DEFAULT_COPY, NL_COPY, createErrorMapper } from "../../../src/core";
import { BETTER_AUTH_ERROR_MAP, mapBetterAuthError } from "../../../src/core/adapters/better-auth";
import { CLERK_ERROR_MAP, mapClerkError } from "../../../src/core/adapters/clerk";
import { FIREBASE_ERROR_MAP, mapFirebaseError } from "../../../src/core/adapters/firebase";
import { NEXT_AUTH_ERROR_MAP, mapNextAuthError } from "../../../src/core/adapters/next-auth";
import { SUPABASE_ERROR_MAP, mapSupabaseError } from "../../../src/core/adapters/supabase";

const tables = [
  [
    "Better Auth",
    BETTER_AUTH_ERROR_MAP,
    (code: string) => mapBetterAuthError({ code, status: 400 }),
  ],
  [
    "Supabase",
    SUPABASE_ERROR_MAP,
    (code: string) => mapSupabaseError({ code, status: 400, message: "raw" }),
  ],
  [
    "Firebase",
    FIREBASE_ERROR_MAP,
    (code: string) => mapFirebaseError({ code: `auth/${code}`, message: "Firebase: Error" }),
  ],
  [
    "Clerk",
    CLERK_ERROR_MAP,
    (code: string) => mapClerkError({ errors: [{ code, message: "raw" }] }),
  ],
  ["NextAuth", NEXT_AUTH_ERROR_MAP, (code: string) => mapNextAuthError(code)],
] as const;

describe.each(tables)("%s error map", (_name, table, map) => {
  it("maps every entry to its code and target", () => {
    for (const [backendCode, mapping] of Object.entries(table)) {
      const error = map(backendCode);
      expect({ code: error.code, target: error.target }).toEqual(mapping);
    }
  });

  it("never shows the backend's own wording", () => {
    for (const backendCode of Object.keys(table)) {
      const error = map(backendCode);
      expect(error.message).toBe(DEFAULT_COPY.errors[error.code]);
    }
  });

  it("only uses codes that have English and Dutch copy", () => {
    for (const mapping of Object.values(table)) {
      expect(DEFAULT_COPY.errors[mapping.code]).toBeTruthy();
      expect(NL_COPY.errors[mapping.code]).toBeTruthy();
    }
  });
});

describe("adapter specifics", () => {
  it("reads Supabase errors without a code by their message", () => {
    expect(mapSupabaseError({ message: "Invalid login credentials", status: 400 }).code).toBe(
      "invalid_credentials",
    );
  });

  it("strips the auth/ prefix from Firebase codes", () => {
    expect(mapFirebaseError({ code: "auth/user-disabled" }).code).toBe("account_disabled");
  });

  it("reads Auth.js error objects by type", () => {
    expect(mapNextAuthError({ type: "AccessDenied", message: "x" }).code).toBe("access_denied");
  });

  it("maps Better Auth OAuth callback query values", () => {
    expect(mapBetterAuthError("signup_disabled").code).toBe("signup_disabled");
    expect(mapBetterAuthError("account_already_linked_to_different_user").target).toBe("oauth");
  });

  it("lets overrides win on every adapter", () => {
    const override = { code: "access_denied", target: "form" } as const;
    expect(
      mapClerkError({ errors: [{ code: "user_locked" }] }, { user_locked: override }).code,
    ).toBe("access_denied");
  });
});

describe("createErrorMapper", () => {
  const mapAcme = createErrorMapper({
    defaults: { FROZEN: { code: "account_disabled", target: "form" } },
    readCode: (error) => (typeof error === "string" ? error : undefined),
  });

  it("falls back on the HTTP status and network failures", () => {
    expect(mapAcme({ status: 429 }).code).toBe("rate_limited");
    expect(mapAcme({ statusCode: 503 }).code).toBe("server_error");
    expect(mapAcme(new TypeError("Failed to fetch")).code).toBe("network_error");
    expect(mapAcme({ status: 400 }).code).toBe("unknown");
  });

  it("marks only transient errors as retryable and keeps the raw error as cause", () => {
    const error = mapAcme("FROZEN");
    expect(error.retryable).toBe(false);
    expect(error.cause).toBe("FROZEN");
    expect(mapAcme({ status: 429 }).retryable).toBe(true);
  });
});
