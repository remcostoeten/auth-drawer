import {
  createFirebaseAdapter as createCoreFirebaseAdapter,
  type FirebaseAdapterOptions,
} from "@remcostoeten/auth-drawer/core/adapters/firebase";
import { withReactSession } from "../hooks/use-adapter-session";
import type { AuthAdapter } from "../types";

export {
  FIREBASE_ERROR_MAP,
  mapFirebaseError,
} from "@remcostoeten/auth-drawer/core/adapters/firebase";
export type { FirebaseAdapterOptions };

export function createFirebaseAdapter(options: FirebaseAdapterOptions): AuthAdapter {
  return withReactSession(createCoreFirebaseAdapter(options));
}
