import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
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
