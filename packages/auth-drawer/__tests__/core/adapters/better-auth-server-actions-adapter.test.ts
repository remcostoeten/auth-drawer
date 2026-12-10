import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBetterAuthServerActionsAdapter,
  type BetterAuthServerActions,
} from "../../../src/core/adapters/better-auth";

function makeActions() {
  return {
    signIn: vi.fn<BetterAuthServerActions["signIn"]>(async () => ({ success: true })),
    signUp: vi.fn<BetterAuthServerActions["signUp"]>(async () => ({ success: true })),
    signOut: vi.fn<BetterAuthServerActions["signOut"]>(async () => ({ success: true })),
    signInWithOAuth: vi.fn<BetterAuthServerActions["signInWithOAuth"]>(async () => ({
      success: true,
      data: { url: "https://oauth.example/start" },
    })),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createBetterAuthServerActionsAdapter", () => {
  it("notifies the Better Auth session after a successful sign in", async () => {
    const notify = vi.fn<(signal: string) => void>();
    const actions = makeActions();
    const adapter = createBetterAuthServerActionsAdapter({
      client: { $store: { notify } },
      actions,
    });

    await adapter.signIn({ email: "a@b.co", password: "pw", rememberMe: false });

    expect(actions.signIn).toHaveBeenCalledOnce();
    expect(notify).toHaveBeenCalledWith("$sessionSignal");
  });

  it("does not notify when the action fails", async () => {
    const notify = vi.fn<(signal: string) => void>();
    const actions = makeActions();
    actions.signOut.mockResolvedValueOnce({
      success: false,
      error: { code: "server_error", target: "form", message: "x" },
    });
    const adapter = createBetterAuthServerActionsAdapter({
      client: { $store: { notify } },
      actions,
    });

    const result = await adapter.signOut();

    expect(result.success).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it("redirects to the URL the OAuth action returns", async () => {
    const assign = vi.fn<(url: string) => void>();
    vi.stubGlobal("location", { ...window.location, assign });
    const adapter = createBetterAuthServerActionsAdapter({
      client: {},
      actions: makeActions(),
      providers: ["google"],
    });

    await adapter.signInWithOAuth?.("google");

    expect(assign).toHaveBeenCalledWith("https://oauth.example/start");
    expect(adapter.providers).toEqual(["google"]);
  });
});
