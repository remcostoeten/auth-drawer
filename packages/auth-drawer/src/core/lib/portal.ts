import { PORTAL_ID } from "../constants";

let created: HTMLElement | null = null;
let holders = 0;

/**
 * @name acquirePortal
 * @description Returns the `#auth-drawer-portal` element, creating it at the end of `<body>` when the
 * page has none. A created element is shared and removed once every holder released it; an element
 * the page rendered itself is never removed.
 *
 * @example
 * const { element, release } = acquirePortal();
 * onCleanup(release);
 */
export function acquirePortal() {
  const existing = document.getElementById(PORTAL_ID);
  if (existing && existing !== created) return { element: existing, release: () => undefined };

  if (!created) {
    created = document.createElement("div");
    created.id = PORTAL_ID;
    document.body.appendChild(created);
  }
  holders += 1;
  const element = created;
  let released = false;

  function release() {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0 || created !== element) return;
    element.remove();
    created = null;
  }

  return { element, release };
}
