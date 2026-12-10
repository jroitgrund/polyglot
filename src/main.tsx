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

// After a sign-out the app restarts, as if it never had a session.
onSignOut(() => {
  window.location.reload();
});

const startup = startApp();

createRoot(root).render(
  <StrictMode>
    <Suspense>
      <App startup={startup} />
    </Suspense>
  </StrictMode>,
);
