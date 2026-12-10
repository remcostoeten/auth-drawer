import {
  createBetterAuthAdapter as createCoreBetterAuthAdapter,
  createBetterAuthServerActionsAdapter as createCoreServerActionsAdapter,
  mapBetterAuthSession,
  type BetterAuthAdapterOptions,
  type BetterAuthFeature,
  type BetterAuthServerActionsAdapterOptions,
} from "@remcostoeten/auth-drawer/core/adapters/better-auth";
import type { AuthAdapter } from "../types";

export {
  BETTER_AUTH_ERROR_MAP,
  createBetterAuthServerActions,
  mapBetterAuthError,
  notifyBetterAuthSession,
  resolveBetterAuthError,
  toSerializableAuthError,
} from "@remcostoeten/auth-drawer/core/adapters/better-auth";
export type {
  BetterAuthErrorMap,
  BetterAuthErrorMapping,
  BetterAuthServerActions,
  BetterAuthServerActionsOptions,
  ServerActionResult,
  ServerOAuthResult,
} from "@remcostoeten/auth-drawer/core/adapters/better-auth";
export type { BetterAuthAdapterOptions, BetterAuthFeature, BetterAuthServerActionsAdapterOptions };

type SessionClient = BetterAuthAdapterOptions["client"];

function clientSessionHook(client: SessionClient) {
  return function useSession() {
    const session = client.useSession?.();
    return {
      data: mapBetterAuthSession(session?.data),
      isPending: Boolean(session?.isPending),
      error: session?.error ?? null,
    };
  };
}

export function createBetterAuthAdapter(options: BetterAuthAdapterOptions): AuthAdapter {
  return {
    ...createCoreBetterAuthAdapter(options),
    useSession: clientSessionHook(options.client),
  };
}

/**
 * @name createBetterAuthServerActionsAdapter
 * @description React adapter for Better Auth behind server actions. Mutations call the actions,
 * the session comes from the client's `useSession` and refreshes after each change.
 *
 * @example
 * const adapter = createBetterAuthServerActionsAdapter({ client: authClient, actions, providers: ["google"] });
 */
export function createBetterAuthServerActionsAdapter(
  options: BetterAuthServerActionsAdapterOptions,
): AuthAdapter {
  return {
    ...createCoreServerActionsAdapter(options),
    useSession: clientSessionHook(options.client),
  };
}
