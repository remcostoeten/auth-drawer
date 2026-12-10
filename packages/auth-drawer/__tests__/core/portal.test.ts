import { afterEach, describe, expect, it } from "vitest";
import { PORTAL_ID, acquirePortal } from "../../src/core";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("acquirePortal", () => {
  it("creates the portal when the page has none and removes it after the last release", () => {
    const first = acquirePortal();
    const second = acquirePortal();

    expect(first.element).toBe(second.element);
    expect(document.getElementById(PORTAL_ID)).toBe(first.element);

    first.release();
    expect(document.getElementById(PORTAL_ID)).not.toBeNull();
    second.release();
    expect(document.getElementById(PORTAL_ID)).toBeNull();
  });

  it("uses and keeps a portal the page rendered itself", () => {
    const own = document.createElement("div");
    own.id = PORTAL_ID;
    document.body.appendChild(own);

    const portal = acquirePortal();
    portal.release();

    expect(portal.element).toBe(own);
    expect(document.getElementById(PORTAL_ID)).toBe(own);
  });

  it("ignores a second release from the same holder", () => {
    const first = acquirePortal();
    const second = acquirePortal();
    first.release();
    first.release();
    expect(document.getElementById(PORTAL_ID)).toBe(second.element);
    second.release();
  });
});
