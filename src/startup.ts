import { restoreSession } from "./auth/auth.ts";
import { claimLocalCopy } from "./storage/syncStorage.ts";
import { useAppStore } from "./store.ts";

export type Startup =
  | { readonly kind: "signedOut" }
  | { readonly kind: "ready"; readonly email: string }
  | { readonly kind: "failed"; readonly message: string };

export async function startApp(): Promise<Startup> {
  try {
    const session = await restoreSession();
    if (session === undefined) {
      return { kind: "signedOut" };
    }
    claimLocalCopy(session.userId);
    await useAppStore.persist.rehydrate();
    return { kind: "ready", email: session.email };
  } catch (error) {
    return { kind: "failed", message: error instanceof Error ? error.message : String(error) };
  }
}
