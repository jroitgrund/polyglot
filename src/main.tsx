import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { tabLock } from "./tabLock.ts";
import { AppFrame } from "./ui/AppFrame.tsx";
import { OtherTabScreen } from "./ui/StatusScreens.tsx";

// A new service worker activates at once and reloads the page. Without the reload, the page of the
// old build would ask for its lazy chunks, which the new service worker deleted.
void registerSW({ immediate: true });

const rootElement = document.querySelector("#root");
if (!rootElement) {
  throw new Error("index.html has no #root element");
}
const root = createRoot(rootElement);

// Two tabs would overwrite each other's data, so the app modules load only in the tab that holds
// the lock.
await tabLock(() => {
  root.render(
    <StrictMode>
      <AppFrame>
        <OtherTabScreen />
      </AppFrame>
    </StrictMode>,
  );
});
const { createApp } = await import("./app.tsx");
root.render(<StrictMode>{createApp()}</StrictMode>);
