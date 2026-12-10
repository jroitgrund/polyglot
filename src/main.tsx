import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { tabLock } from "./tabLock.ts";
import { AppFrame } from "./ui/AppFrame.tsx";
import { OtherTabScreen } from "./ui/StatusScreens.tsx";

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
