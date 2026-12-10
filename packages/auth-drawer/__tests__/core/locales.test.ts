import { describe, expect, it } from "vitest";
import { DEFAULT_COPY, NL_COPY, resolveCopyGroup } from "../../src/core";

function leafKeys(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(child) || typeof child !== "object" || child === null) return [path];
    return leafKeys(child, path);
  });
}

describe("NL_COPY", () => {
  it("translates every text except the provider names", () => {
    const { providers: _providers, ...defaultOAuth } = DEFAULT_COPY.oauth;
    const expected = leafKeys({ ...DEFAULT_COPY, oauth: defaultOAuth });
    expect(leafKeys(NL_COPY).sort()).toEqual(expected.sort());
  });

  it("keeps the template tokens the UI fills in", () => {
    expect(NL_COPY.magicLink.sentSubtitle).toContain("{{email}}");
    expect(NL_COPY.magicLink.resendCountdown).toContain("{{seconds}}");
    expect(NL_COPY.oauth.continueWith).toContain("{{provider}}");
  });

  it("resolves through the normal copy merge", () => {
    const copy = resolveCopyGroup({ ui: { copy: NL_COPY } });
    expect(copy.login.submit).toBe("Inloggen");
    expect(copy.errors.invalid_credentials).toBe("E-mailadres of wachtwoord klopt niet.");
    expect(copy.oauth.providers.google).toBe(DEFAULT_COPY.oauth.providers.google);
  });
});

describe("localizeAuthError", () => {
  it("translates errors that carry the built-in English message", async () => {
    const { createAuthError, localizeAuthError } = await import("../../src/core");
    const error = createAuthError("invalid_credentials", "form");
    expect(localizeAuthError(error, NL_COPY.errors).message).toBe(
      "E-mailadres of wachtwoord klopt niet.",
    );
  });

  it("keeps a message the adapter wrote itself", async () => {
    const { createAuthError, localizeAuthError } = await import("../../src/core");
    const error = createAuthError("email_taken", "email", { message: "That email is taken." });
    expect(localizeAuthError(error, NL_COPY.errors).message).toBe("That email is taken.");
  });
});
