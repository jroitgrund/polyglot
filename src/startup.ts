import { getAccessToken, restoreSession } from "./auth/auth.ts";
import type { AppData } from "./storage/appData.ts";
import { loadAppData } from "./storage/drive.ts";

export type Startup =
  | { readonly kind: "signedOut" }
  | { readonly kind: "ready"; readonly email: string; readonly appData: AppData }
  | { readonly kind: "failed"; readonly message: string };

export async function startApp(): Promise<Startup> {
  try {
    const session = await restoreSession();
    if (session === undefined) {
      return { kind: "signedOut" };
    }
    const { data } = await loadAppData(await getAccessToken());
    return { kind: "ready", email: session.email, appData: data };
  } catch (error) {
    return { kind: "failed", message: error instanceof Error ? error.message : String(error) };
  }
}
