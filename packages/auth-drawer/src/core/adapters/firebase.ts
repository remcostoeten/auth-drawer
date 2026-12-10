import type {
  AuthAdapter,
  AuthResult,
  AuthSessionState,
  OAuthProvider,
  SessionSource,
} from "../types";
import { createAdapterError } from "../errors";
import {
  createErrorMapper,
  type ErrorMap,
  type ErrorMapper,
  type ErrorMapping,
} from "../error-map";
import { createSubscriptionSession } from "../session";

type FirebaseAuthLike = {
  currentUser?: any;
  onAuthStateChanged?: (
    callback: (user: any | null) => void,
    error?: (error: unknown) => void,
  ) => () => void;
};

export interface FirebaseAdapterOptions {
  auth: FirebaseAuthLike;
  createUserWithEmailAndPassword: (
    auth: FirebaseAuthLike,
    email: string,
    password: string,
  ) => Promise<any>;
  signInWithEmailAndPassword: (
    auth: FirebaseAuthLike,
    email: string,
    password: string,
  ) => Promise<any>;
  signOut: (auth: FirebaseAuthLike) => Promise<void>;
  sendPasswordResetEmail?: (auth: FirebaseAuthLike, email: string) => Promise<void>;
  updatePassword?: (user: any, newPassword: string) => Promise<void>;
  signInWithRedirect?: (auth: FirebaseAuthLike, provider: unknown) => Promise<void>;
  providerFactory?: (provider: string) => unknown;
  providers?: OAuthProvider[];
  requireName?: boolean;
  /** Extra or replacement error mappings, keyed by backend error code. */
  errorMap?: ErrorMap;
}

/**
 * @name FIREBASE_ERROR_MAP
 * @description Firebase Auth error codes, without the `auth/` prefix, mapped to drawer errors.
 *
 * @example
 * const { code, target } = FIREBASE_ERROR_MAP["email-already-in-use"];
 */
export const FIREBASE_ERROR_MAP = {
  "invalid-email": { code: "invalid_email", target: "email" },
  "missing-email": { code: "required", target: "email" },
  "missing-password": { code: "required", target: "password" },
  "email-already-in-use": { code: "email_taken", target: "email" },
  "weak-password": { code: "weak_password", target: "password" },
  "password-does-not-meet-requirements": { code: "weak_password", target: "password" },
  "user-not-found": { code: "user_not_found", target: "email" },
  "wrong-password": { code: "invalid_credentials", target: "form" },
  "invalid-password": { code: "invalid_credentials", target: "form" },
  "invalid-credential": { code: "invalid_credentials", target: "form" },
  "invalid-login-credentials": { code: "invalid_credentials", target: "form" },
  "user-disabled": { code: "account_disabled", target: "form" },
  "admin-restricted-operation": { code: "signup_disabled", target: "form" },
  "operation-not-allowed": { code: "provider_unavailable", target: "form" },
  "unauthorized-domain": { code: "provider_unavailable", target: "oauth" },
  "operation-not-supported-in-this-environment": { code: "provider_unavailable", target: "oauth" },
  "web-storage-unsupported": { code: "provider_unavailable", target: "oauth" },
  "account-exists-with-different-credential": {
    code: "account_exists_with_other_method",
    target: "oauth",
  },
  "credential-already-in-use": { code: "account_exists_with_other_method", target: "oauth" },
  "popup-blocked": { code: "popup_blocked", target: "oauth" },
  "popup-closed-by-user": { code: "oauth_cancelled", target: "oauth" },
  "cancelled-popup-request": { code: "oauth_cancelled", target: "oauth" },
  "user-cancelled": { code: "oauth_cancelled", target: "oauth" },
  "invalid-action-code": { code: "invalid_code", target: "form" },
  "invalid-verification-code": { code: "invalid_code", target: "form" },
  "expired-action-code": { code: "expired", target: "form" },
  "code-expired": { code: "expired", target: "form" },
  "requires-recent-login": { code: "expired", target: "form" },
  "user-token-expired": { code: "expired", target: "form" },
  "captcha-check-failed": { code: "captcha_failed", target: "form" },
  "too-many-requests": { code: "rate_limited", target: "form" },
  "quota-exceeded": { code: "rate_limited", target: "form" },
  "network-request-failed": { code: "network_error", target: "form" },
  timeout: { code: "network_error", target: "form" },
  "internal-error": { code: "server_error", target: "form" },
} as const satisfies Record<string, ErrorMapping>;

function readFirebaseCode(error: unknown) {
  if (error === null || typeof error !== "object" || !("code" in error)) return undefined;
  return typeof error.code === "string"
    ? error.code.toLowerCase().replace(/^auth\//, "")
    : undefined;
}

/**
 * @name mapFirebaseError
 * @description Converts a Firebase Auth error into an `AuthUiError`.
 *
 * @example
 * mapFirebaseError({ code: "auth/user-disabled" }).code;
 */
export const mapFirebaseError: ErrorMapper = createErrorMapper({
  defaults: FIREBASE_ERROR_MAP,
  readCode: readFirebaseCode,
});

function mapUser(user: any): AuthSessionState {
  return {
    user: {
      id: user.uid,
      email: user.email ?? "",
      name: user.displayName,
      image: user.photoURL,
    },
    session: user,
  };
}

function createFirebaseSession(auth: FirebaseAuthLike): SessionSource {
  return createSubscriptionSession(
    () => ({
      data: auth.currentUser ? mapUser(auth.currentUser) : null,
      isPending: Boolean(auth.onAuthStateChanged),
      error: null,
    }),
    (set) => {
      if (!auth.onAuthStateChanged) return;

      const unsubscribe = auth.onAuthStateChanged(
        (user) => set({ data: user ? mapUser(user) : null, isPending: false }),
        (error) => set({ error, isPending: false }),
      );

      return () => unsubscribe?.();
    },
  );
}

/**
 * @name createFirebaseAdapter
 * @description Builds an adapter from Firebase auth functions. The `session` source follows
 * `auth.onAuthStateChanged`.
 *
 * @example
 * const adapter = createFirebaseAdapter({ auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut });
 */
export function createFirebaseAdapter(options: FirebaseAdapterOptions): AuthAdapter {
  const mapError = (error: unknown) => mapFirebaseError(error, options.errorMap);
  const { auth } = options;

  return {
    id: "firebase",
    providers: options.providers ?? ["github", "google"],
    requiresName: options.requireName,
    async signIn(input) {
      try {
        const data = await options.signInWithEmailAndPassword(auth, input.email, input.password);
        return { success: true, data };
      } catch (error) {
        return { success: false, error: mapError(error) };
      }
    },
    async signUp(input) {
      try {
        const data = await options.createUserWithEmailAndPassword(
          auth,
          input.email,
          input.password,
        );
        return { success: true, data };
      } catch (error) {
        return { success: false, error: mapError(error) };
      }
    },
    async signOut() {
      await options.signOut(auth);
      return { success: true };
    },
    requestPasswordReset: options.sendPasswordResetEmail
      ? async (email) => {
          try {
            await options.sendPasswordResetEmail?.(auth, email);
            return { success: true };
          } catch (error) {
            return { success: false, error: mapError(error) };
          }
        }
      : undefined,
    resetPassword: options.updatePassword
      ? async ({ newPassword }): Promise<AuthResult> => {
          try {
            if (!auth.currentUser) {
              return { success: false, error: createAdapterError("user_not_found", "form") };
            }
            await options.updatePassword?.(auth.currentUser, newPassword);
            return { success: true };
          } catch (error) {
            return { success: false, error: mapError(error) };
          }
        }
      : undefined,
    signInWithOAuth:
      options.signInWithRedirect && options.providerFactory
        ? async (provider) => {
            try {
              await options.signInWithRedirect?.(auth, options.providerFactory?.(provider));
              return new Promise(() => undefined);
            } catch (error) {
              return { success: false, error: mapError(error) };
            }
          }
        : undefined,
    session: createFirebaseSession(auth),
    normalizeError: mapError,
  };
}
