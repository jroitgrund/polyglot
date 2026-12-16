import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GOOGLE_AUTHORITY, GOOGLE_CLIENT_ID } from "../auth/googleClient.ts";
import { type AppData, DEFAULT_APP_DATA, serializeAppData } from "./appData.ts";
import { createSyncStorage, LOCAL_COPY_KEY } from "./syncStorage.ts";

const CHANGED: AppData = { ...DEFAULT_APP_DATA, pressedButtons: ["forgot"] };

beforeEach(() => {
  window.localStorage.setItem(
    `oidc.user:${GOOGLE_AUTHORITY}:${GOOGLE_CLIENT_ID}`,
    JSON.stringify({ access_token: "token", token_type: "Bearer", profile: { sub: "ada" } }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function stubDrive(data: AppData) {
  const drive = vi.fn<(url: string) => Promise<Response>>((url) =>
    Promise.resolve(
      new Response(
        url.includes("alt=media")
          ? serializeAppData(data)
          : JSON.stringify({ files: [{ id: "file" }] }),
      ),
    ),
  );
  vi.stubGlobal("fetch", drive);
  return drive;
}

function comeBack(): void {
  document.dispatchEvent(new Event("visibilitychange"));
}

test("gets the changes of another device when the user comes back to the app", async () => {
  stubDrive(DEFAULT_APP_DATA);
  const onSynced = vi.fn<(data: AppData) => void>();
  await createSyncStorage(onSynced).getItem(LOCAL_COPY_KEY);
  stubDrive(CHANGED);
  comeBack();
  await vi.waitFor(() => {
    expect(onSynced).toHaveBeenCalledWith(CHANGED);
  });
});
