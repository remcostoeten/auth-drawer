import type {
  AuthAdapter,
  AuthResult,
  CredentialAuthInput,
  OAuthProvider,
  AuthSessionState,
} from "../types";
import { STATIC_SESSION, createSessionStore } from "../session";
import { mapBetterAuthError, type BetterAuthErrorMap } from "./better-auth-errors";
import type { BetterAuthServerActions } from "./better-auth-server";

export {
  BETTER_AUTH_ERROR_MAP,
  mapBetterAuthError,
  resolveBetterAuthError,
  toSerializableAuthError,
} from "./better-auth-errors";
export type { BetterAuthErrorMap, BetterAuthErrorMapping } from "./better-auth-errors";
export { createBetterAuthServerActions } from "./better-auth-server";
export type {
  BetterAuthServerActions,
  BetterAuthServerActionsOptions,
  ServerActionResult,
  ServerOAuthResult,
} from "./better-auth-server";

type BetterAuthClient = {
  options?: { socialProviders?: OAuthProvider[] };
  signIn?: {
    email?: (input: {
      email: string;
      password: string;
      rememberMe?: boolean;
      callbackURL?: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
    social?: (input: {
      provider: string;
      callbackURL?: string;
      newUserCallbackURL?: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
    magicLink?: (input: {
      email: string;
      callbackURL?: string;
      newUserCallbackURL?: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
    emailOtp?: (input: {
      email: string;
      otp: string;
      callbackURL?: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
    anonymous?: () => Promise<{ data?: unknown; error?: unknown }>;
    passkey?: (input?: { autoFill?: boolean }) => Promise<{ data?: unknown; error?: unknown }>;
  };
  signUp?: {
    email?: (input: {
      email: string;
      password: string;
      name: string;
      callbackURL?: string;
    }) => Promise<{ data?: unknown; error?: unknown }>;
  };
  signOut?: () => Promise<{ data?: unknown; error?: unknown }>;
  requestPasswordReset?: (input: {
    email: string;
    redirectTo?: string;
  }) => Promise<{ data?: unknown; error?: unknown }>;
  emailOtp?: {
    sendVerificationOtp?: (input: {
      email: string;
      type: "sign-in";
    }) => Promise<{ data?: unknown; error?: unknown }>;
  };
  getSession?: () => Promise<{ data?: any; error?: unknown }>;
  useSession?: () => { data?: any; isPending?: boolean; error?: unknown };
  $store?: { notify?: (signal: string) => void };
};

/**
 * Optional Better Auth plugins the adapter should expose to the drawer. A real Better Auth client
 * is a Proxy that returns a function for every property, so plugin support cannot be detected
 * from the client and has to be declared here.
 */
export type BetterAuthFeature = "magicLink" | "emailOtp" | "anonymous" | "passkey";

export interface BetterAuthAdapterOptions<TClient extends BetterAuthClient = BetterAuthClient> {
  client: TClient;
  callbackURL?: string;
  newUserCallbackURL?: string;
  providers?: OAuthProvider[];
  requireName?: boolean;
  passwordResetRedirectTo?: string;
  /** Plugins installed on the client. Defaults to none. */
  features?: BetterAuthFeature[];
  /** Extra or replacement error mappings, keyed by Better Auth error code. */
  errorMap?: BetterAuthErrorMap;
}

function resultWith(errorMap: BetterAuthErrorMap | undefined) {
  return function result(data: unknown, error: unknown): AuthResult {
    if (error) return { success: false, error: mapBetterAuthError(error, errorMap) };
    return { success: true, data };
  };
}

/** Better Auth names the X provider `twitter`. */
function betterAuthProviderId(provider: string) {
  return provider === "x" ? "twitter" : provider;
}

/** Default OAuth providers when none are configured explicitly. */
const DEFAULT_OAUTH_PROVIDERS: OAuthProvider[] = ["github", "google"];

type SessionPayload = { user?: unknown; session?: unknown } | null | undefined;

/**
 * @name mapBetterAuthSession
 * @description Maps a Better Auth session payload to the neutral session state. Shared with the React
 * wrapper so the client hook and the session store produce the same shape.
 *
 * @example
 * mapBetterAuthSession({ user, session })?.user;
 */
export function mapBetterAuthSession(payload: SessionPayload) {
  if (!payload) return null;
  return {
    user: (payload.user ?? null) as AuthSessionState["user"],
    session: payload.session ?? payload,
  };
}

function noop() {
  return undefined;
}

function createBetterAuthSession(client: BetterAuthClient) {
  if (typeof client.getSession !== "function") return { source: STATIC_SESSION, refresh: noop };

  return createSessionStore(async () => {
    try {
      const response = await client.getSession?.();
      return { data: mapBetterAuthSession(response?.data), error: response?.error ?? null };
    } catch (error) {
      return { data: null, error };
    }
  });
}

/**
 * @name createBetterAuthAdapter
 * @description Builds an adapter for a Better Auth client. The neutral `session` source is backed
 * by `client.getSession()` and refreshes after sign in, sign up, sign out and passkey sign in.
 *
 * @example
 * const adapter = createBetterAuthAdapter({ client: authClient, features: ["magicLink"] });
 */
export function createBetterAuthAdapter(options: BetterAuthAdapterOptions): AuthAdapter {
  const { client, callbackURL = "/", newUserCallbackURL, passwordResetRedirectTo } = options;
  // A real Better Auth client is a Proxy: every property access (including
  // `client.options.socialProviders`) returns a truthy proxy that lazily builds
  // an RPC path, so it can NOT be used with `??` to detect "unset" — it would
  // poison `providers` with a non-array value that crashes ("Cannot convert
  // object to primitive value") the first time the UI evaluates
  // `providers.length`. Only trust it when it's an actual array.
  const clientProviders = client.options?.socialProviders;
  const providers =
    options.providers ??
    (Array.isArray(clientProviders) ? clientProviders : DEFAULT_OAUTH_PROVIDERS);

  const { source, refresh } = createBetterAuthSession(client);
  const result = resultWith(options.errorMap);

  function refreshAfter(response: { data?: unknown; error?: unknown } | undefined) {
    if (!response?.error) refresh();
    return result(response?.data, response?.error);
  }

  const adapter: AuthAdapter = {
    id: "better-auth",
    providers,
    requiresName: options.requireName ?? true,
    async signIn(input: CredentialAuthInput) {
      const response = await client.signIn?.email?.({
        email: input.email,
        password: input.password,
        rememberMe: input.rememberMe,
        callbackURL,
      });
      return refreshAfter(response);
    },
    async signUp(input) {
      const response = await client.signUp?.email?.({
        email: input.email,
        password: input.password,
        name: input.name,
        callbackURL: newUserCallbackURL ?? callbackURL,
      });
      return refreshAfter(response);
    },
    async signOut() {
      const response = await client.signOut?.();
      return refreshAfter(response);
    },
    async requestPasswordReset(email) {
      const redirectTo =
        passwordResetRedirectTo ??
        (typeof window !== "undefined"
          ? `${window.location.origin}/reset-password`
          : "/reset-password");
      const response = await client.requestPasswordReset?.({ email, redirectTo });
      return result(response?.data, response?.error);
    },
    async signInWithOAuth(provider) {
      const response = await client.signIn?.social?.({
        provider: betterAuthProviderId(provider),
        callbackURL,
        newUserCallbackURL: newUserCallbackURL ?? callbackURL,
      });
      return result(response?.data, response?.error);
    },
    session: source,
    normalizeError: (error) => mapBetterAuthError(error, options.errorMap),
  };

  const features: NonNullable<AuthAdapter["features"]> = {};
  const wanted = new Set<BetterAuthFeature>(options.features ?? []);

  if (wanted.has("magicLink")) {
    features.magicLink = {
      signIn: async (email) => {
        const response = await client.signIn?.magicLink?.({
          email,
          callbackURL,
          newUserCallbackURL,
        });
        return result(response?.data, response?.error);
      },
    };
  }

  if (wanted.has("emailOtp")) {
    features.emailOtp = {
      sendVerificationOtp: async (email) => {
        const response = await client.emailOtp?.sendVerificationOtp?.({ email, type: "sign-in" });
        return result(response?.data, response?.error);
      },
      signIn: async (email, otp) => {
        const response = await client.signIn?.emailOtp?.({ email, otp, callbackURL });
        return result(response?.data, response?.error);
      },
    };
  }

  if (wanted.has("anonymous")) {
    features.anonymous = {
      signIn: async () => {
        const response = await client.signIn?.anonymous?.();
        return result(response?.data, response?.error);
      },
    };
  }

  if (wanted.has("passkey")) {
    features.passkey = {
      signIn: async () => {
        const response = await client.signIn?.passkey?.();
        return refreshAfter(response);
      },
    };
  }

  if (Object.keys(features).length > 0) adapter.features = features;

  return adapter;
}

export type BetterAuthServerActionsAdapterOptions = {
  client: BetterAuthClient;
  actions: BetterAuthServerActions;
  providers?: OAuthProvider[];
  requireName?: boolean;
};

/**
 * @name notifyBetterAuthSession
 * @description Tells the Better Auth client to re-read the session, so `useSession` picks up a
 * session that a server action created or ended.
 *
 * @example
 * await signInAction(input);
 * notifyBetterAuthSession(authClient);
 */
export function notifyBetterAuthSession(client: BetterAuthClient) {
  // Better Auth has no public refetch outside the hook; its own sign-in calls fire this signal.
  client.$store?.notify?.("$sessionSignal");
}

/**
 * @name createBetterAuthServerActionsAdapter
 * @description Builds an adapter whose sign in, sign up, sign out and OAuth calls go through server
 * actions made with `createBetterAuthServerActions`. The session is read from the Better Auth client
 * and refreshed after every successful change.
 *
 * @example
 * const adapter = createBetterAuthServerActionsAdapter({
 *   client: authClient,
 *   actions: { signIn: signInAction, signUp: signUpAction, signOut: signOutAction, signInWithOAuth: oauthAction },
 *   providers: ["google"],
 * });
 */
export function createBetterAuthServerActionsAdapter(
  options: BetterAuthServerActionsAdapterOptions,
): AuthAdapter {
  const { client, actions } = options;
  const { source, refresh } = createBetterAuthSession(client);

  function refreshAfter(response: AuthResult) {
    if (response.success) {
      refresh();
      notifyBetterAuthSession(client);
    }
    return response;
  }

  return {
    id: "better-auth-server-actions",
    providers: options.providers ?? [],
    requiresName: options.requireName ?? true,
    signIn: async (input) => refreshAfter(await actions.signIn(input)),
    signUp: async (input) => refreshAfter(await actions.signUp(input)),
    signOut: async () => refreshAfter(await actions.signOut()),
    async signInWithOAuth(provider) {
      const response = await actions.signInWithOAuth(provider);
      if (response.success && typeof window !== "undefined")
        window.location.assign(response.data.url);
      return response;
    },
    session: source,
    normalizeError: (error) => mapBetterAuthError(error),
  };
}
