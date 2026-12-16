import { useCallback } from "react";
import {
  isRouteErrorResponse,
  Outlet,
  useNavigate,
  useRouteError,
  useSearchParams,
} from "react-router";
import { signIn, signInErrorOf, signInErrorPath } from "../auth/auth.ts";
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
  const navigate = useNavigate();
  const handleSignIn = useCallback(() => {
    void signIn().catch((error: unknown) =>
      navigate(signInErrorPath(errorMessage(error)), { replace: true }),
    );
  }, [navigate]);
  return (
    <SignInScreen error={signInErrorOf(searchParams)} online={online} onSignIn={handleSignIn} />
  );
}

// An installed PWA has no reload button.
function reloadApp(): void {
  window.location.reload();
}

export function ErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : errorMessage(error);
  return (
    <AppFrame>
      <ErrorScreen title="The app could not start" detail={message} onRetry={reloadApp} />
    </AppFrame>
  );
}
