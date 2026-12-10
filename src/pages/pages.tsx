import { useCallback } from "react";
import { isRouteErrorResponse, Outlet, useRouteError, useSearchParams } from "react-router";
import { signIn } from "../auth/auth.ts";
import { errorMessage } from "../errors.ts";
import { AppFrame } from "../ui/AppFrame.tsx";
import { SignInScreen } from "../ui/SignInScreen.tsx";
import { ErrorScreen } from "../ui/StatusScreens.tsx";
import { useOnline } from "./browserState.ts";

export function AppLayout() {
  return (
    <AppFrame>
      <Outlet />
    </AppFrame>
  );
}

export function SignInPage() {
  const [searchParams] = useSearchParams();
  const online = useOnline();
  const handleSignIn = useCallback(() => {
    void signIn();
  }, []);
  return <SignInScreen error={searchParams.get("error")} online={online} onSignIn={handleSignIn} />;
}

export function ErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : errorMessage(error);
  return (
    <AppFrame>
      <ErrorScreen message={`The app could not start: ${message}`} />
    </AppFrame>
  );
}
