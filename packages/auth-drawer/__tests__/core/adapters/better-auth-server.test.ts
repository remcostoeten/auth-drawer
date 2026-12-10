import { describe, expect, it, vi } from "vitest";
import { createBetterAuthServerActions } from "../../../src/core/adapters/better-auth-server";

class APIError extends Error {
  constructor(
    public statusCode: number,
    public body: { code: string },
  ) {
    super(body.code);
  }
}

function makeAuth() {
  return {
    api: {
      signInEmail: vi.fn<(input: object) => Promise<object>>(async () => ({ token: "t" })),
      signUpEmail: vi.fn<(input: object) => Promise<object>>(async () => ({ token: "t" })),
      signOut: vi.fn<(input: object) => Promise<object>>(async () => ({ success: true })),
      signInSocial: vi.fn<(input: object) => Promise<object>>(async () => ({
        url: "https://accounts.google.com/o/oauth2",
        redirect: false,
      })),
    },
  };
}

const headers = () => new Headers({ cookie: "a=b" });
const credentials = { email: "ada@example.com", password: "correct horse", rememberMe: true };

describe("createBetterAuthServerActions", () => {
  it("signs in with request headers and runs onSuccess", async () => {
    const auth = makeAuth();
    const onSuccess = vi.fn<() => void>();
    const actions = createBetterAuthServerActions({ auth, headers, onSuccess });

    expect(await actions.signIn(credentials)).toEqual({ success: true });
    expect(auth.api.signInEmail).toHaveBeenCalledWith({
      body: { ...credentials, callbackURL: "/" },
      headers: expect.any(Headers),
    });
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it("returns a serializable mapped error and skips onSuccess on failure", async () => {
    const auth = makeAuth();
    auth.api.signUpEmail.mockRejectedValueOnce(new APIError(400, { code: "PASSWORD_TOO_SHORT" }));
    const onSuccess = vi.fn<() => void>();
    const actions = createBetterAuthServerActions({ auth, headers, onSuccess });

    const result = await actions.signUp({ ...credentials, name: "Ada" });
    expect(result).toEqual({
      success: false,
      error: {
        code: "weak_password",
        target: "password",
        message: "Use at least 8 characters.",
        retryable: false,
      },
    });
    expect(structuredClone(result)).toEqual(result);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("rejects malformed input without calling Better Auth", async () => {
    const auth = makeAuth();
    const actions = createBetterAuthServerActions({ auth, headers });
    const result = await actions.signIn({ email: "", password: "x", rememberMe: false });
    expect(result.success).toBe(false);
    expect(auth.api.signInEmail).not.toHaveBeenCalled();
  });

  it("returns the OAuth URL instead of redirecting", async () => {
    const auth = makeAuth();
    const actions = createBetterAuthServerActions({ auth, headers, providers: ["google"] });
    expect(await actions.signInWithOAuth("google")).toEqual({
      success: true,
      data: { url: "https://accounts.google.com/o/oauth2" },
    });
    expect(auth.api.signInSocial).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ provider: "google", disableRedirect: true }),
      }),
    );
  });

  it("refuses providers that are not enabled", async () => {
    const auth = makeAuth();
    const actions = createBetterAuthServerActions({ auth, headers, providers: ["google"] });
    const result = await actions.signInWithOAuth("github");
    expect(!result.success && result.error.code).toBe("provider_unavailable");
    expect(auth.api.signInSocial).not.toHaveBeenCalled();
  });

  it("applies errorMap overrides", async () => {
    const auth = makeAuth();
    auth.api.signInEmail.mockRejectedValueOnce(new APIError(403, { code: "TWO_FACTOR_REQUIRED" }));
    const actions = createBetterAuthServerActions({
      auth,
      headers,
      errorMap: { TWO_FACTOR_REQUIRED: { code: "email_not_verified", target: "form" } },
    });
    const result = await actions.signIn(credentials);
    expect(!result.success && result.error.code).toBe("email_not_verified");
  });
});
