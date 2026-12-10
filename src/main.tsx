import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { onSignOut } from "./auth/auth.ts";
import "./index.css";
import { routes } from "./routes.ts";

const root = document.querySelector("#root");
if (!root) {
  throw new Error("index.html has no #root element");
}

const router = createBrowserRouter(routes);

onSignOut(() => {
  void router.navigate("/sign-in");
});

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
