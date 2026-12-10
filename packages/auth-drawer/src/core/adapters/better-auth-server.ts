import { createAuthError, type AuthUiError } from "../auth-errors";
import type { CredentialAuthInput } from "../types";
import {
  mapBetterAuthError,
  toSerializableAuthError,
  type BetterAuthErrorMap,
} from "./better-auth-errors";

type RequestHeaders = Headers | Promise<Headers>;

type BetterAuthServerInstance = {
  api: {
    signInEmail(input: {
      body: { email: string; password: string; rememberMe?: boolean; callbackURL?: string };
      headers: Headers;
    }): Promise<object>;
    signUpEmail(input: {
      body: { email: string; password: string; name: string; callbackURL?: string };
      headers: Headers;
    }): Promise<object>;
    signOut(input: { headers: Headers }): Promise<object>;
    signInSocial(input: {
      body: {
        provider: string;
        callbackURL?: string;
        newUserCallbackURL?: string;
        disableRedirect?: boolean;
      };
      headers: Headers;
    }): Promise<object>;
  };
};

export type BetterAuthServerActionsOptions = {
  auth: BetterAuthServerInstance;
  headers: () => RequestHeaders;
  onSuccess?: () => void;
  providers?: readonly string[];
  callbackURL?: string;
  newUserCallbackURL?: string;
  errorMap?: BetterAuthErrorMap;
};

export type ServerActionResult = { success: true } | { success: false; error: AuthUiError };

export type ServerOAuthResult =
  | { success: true; data: { url: string } }
  | { success: false; error: AuthUiError };

export type BetterAuthServerActions = {
  signIn(input: CredentialAuthInput): Promise<ServerActionResult>;
  signUp(input: CredentialAuthInput & { name: string }): Promise<ServerActionResult>;
  signOut(): Promise<ServerActionResult>;
  signInWithOAuth(provider: string): Promise<ServerOAuthResult>;
};

function isText(value: string | undefined, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function readUrl(response: object) {
  return "url" in response && typeof response.url === "string" ? response.url : null;
}

/**
 * @name createBetterAuthServerActions
 * @description Builds sign in, sign up, sign out and OAuth handlers that call Better Auth on the
 * server. Every result is serializable, so a `"use server"` file can return it as is. Errors go
 * through the Better Auth error map; `onSuccess` runs after a session change, for example
 * `refresh()` from `next/cache`.
 *
 * @example
 * const actions = createBetterAuthServerActions({ auth, headers, onSuccess: refresh });
 * export async function signInAction(input: CredentialAuthInput) {
 *   return actions.signIn(input);
 * }
 */
export function createBetterAuthServerActions(
  options: BetterAuthServerActionsOptions,
): BetterAuthServerActions {
  const { auth, callbackURL = "/", newUserCallbackURL, errorMap } = options;

  function failure(error: unknown) {
    return {
      success: false,
      error: toSerializableAuthError(mapBetterAuthError(error, errorMap)),
    } as const;
  }

  function invalid(code: "invalid_credentials" | "required", target: AuthUiError["target"]) {
    return {
      success: false,
      error: toSerializableAuthError(createAuthError(code, target)),
    } as const;
  }

  async function run(request: (headers: Headers) => Promise<object>): Promise<ServerActionResult> {
    try {
      await request(await options.headers());
      options.onSuccess?.();
      return { success: true };
    } catch (error) {
      return failure(error);
    }
  }

  return {
    async signIn(input) {
      if (!isText(input?.email, 320) || !isText(input?.password, 1024))
        return invalid("invalid_credentials", "form");
      const body = {
        email: input.email,
        password: input.password,
        rememberMe: input.rememberMe === true,
        callbackURL,
      };
      return run((headers) => auth.api.signInEmail({ body, headers }));
    },
    async signUp(input) {
      if (!isText(input?.email, 320) || !isText(input?.password, 1024))
        return invalid("required", "form");
      if (!isText(input.name, 200)) return invalid("required", "form");
      const body = {
        email: input.email,
        password: input.password,
        name: input.name.trim(),
        callbackURL: newUserCallbackURL ?? callbackURL,
      };
      return run((headers) => auth.api.signUpEmail({ body, headers }));
    },
    async signOut() {
      return run((headers) => auth.api.signOut({ headers }));
    },
    async signInWithOAuth(provider) {
      const allowed = options.providers?.includes(provider) ?? isText(provider, 64);
      if (!allowed) {
        return {
          success: false,
          error: toSerializableAuthError(createAuthError("provider_unavailable", "oauth")),
        };
      }
      try {
        const response = await auth.api.signInSocial({
          body: {
            provider: provider === "x" ? "twitter" : provider,
            callbackURL,
            newUserCallbackURL: newUserCallbackURL ?? callbackURL,
            disableRedirect: true,
          },
          headers: await options.headers(),
        });
        const url = readUrl(response);
        if (!url) return failure({ code: "PROVIDER_NOT_FOUND" });
        return { success: true, data: { url } };
      } catch (error) {
        return failure(error);
      }
    },
  };
}
