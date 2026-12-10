import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { onSignOut } from "./auth/auth.ts";
import "./index.css";
import { startApp } from "./startup.ts";

const root = document.querySelector("#root");
if (!root) {
  throw new Error("index.html has no #root element");
}

const startup = startApp();

createRoot(root).render(
  <StrictMode>
    <Suspense>
      <App startup={startup} />
    </Suspense>
  </StrictMode>,
);

// After a sign-out the app restarts, as if it never had a session. Startup itself can delete the
// session, for a failed sign-in, and must then keep its error on the screen.
await startup;
onSignOut(() => {
  window.location.reload();
});
