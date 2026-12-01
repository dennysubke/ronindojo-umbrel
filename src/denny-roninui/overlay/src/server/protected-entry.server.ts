import { redirect } from "@tanstack/react-router";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { JWTService } from "@/lib/effect/jwt.server";
import { roninUiInitFileExists } from "@/lib/effect/roninui-init.server";
import { getSessionCookie } from "@/lib/effect/session.server";
import { setupLockFileExists } from "@/lib/effect/setup-progress.server";
import { roninDojoUpgradeLockFileExists } from "@/lib/effect/upgrade-progress.server";
import { readSessionCookie } from "@/lib/http-session.server";

import { sessionIdentity } from "@/lib/umbrel/password.server";

const verifySession = (session: string | undefined) =>
  session
    ? JWTService.pipe(
        Effect.flatMap((jwtService) => jwtService.verify(session)),
        Effect.flatMap(({ payload }) =>
          Effect.promise(
            async () => payload.username === (await sessionIdentity()),
          ),
        ),
        Effect.match({
          onSuccess: (valid) => valid,
          onFailure: () => false,
        }),
      )
    : Effect.succeed(false);

export const isAuthenticatedRequest = (request: Request) =>
  effectRuntime.runPromise(verifySession(readSessionCookie(request)));

export const requireAuthenticatedRequest = async (request: Request) =>
  (await isAuthenticatedRequest(request))
    ? null
    : new Response("Unauthorized", { status: 401 });

const resolvePageAccess = (pathname: string) =>
  Effect.gen(function* () {
    if (!(yield* roninUiInitFileExists)) return "setup" as const;

    if ((yield* setupLockFileExists) && pathname !== "/install-progress") {
      return "install-progress" as const;
    }

    if (
      (yield* roninDojoUpgradeLockFileExists) &&
      pathname !== "/upgrade-progress"
    ) {
      return "upgrade-progress" as const;
    }

    const session = yield* getSessionCookie;
    return (yield* verifySession(session))
      ? ("allow" as const)
      : ("sign-in" as const);
  });

export const isUserAuthenticated = async (path?: string) => {
  const request = getRequest();
  const url = new URL(path ?? request.url, request.url);
  const currentPath = `${url.pathname}${url.search}`;
  const access = await effectRuntime.runPromise(
    resolvePageAccess(url.pathname),
  );

  switch (access) {
    case "setup":
      throw redirect({ to: "/setup" });
    case "install-progress":
      throw redirect({ to: "/install-progress" });
    case "upgrade-progress":
      throw redirect({ to: "/upgrade-progress" });
    case "sign-in": {
      const callbackUrl = currentPath
        ? `?callbackUrl=${encodeURIComponent(currentPath)}`
        : "";
      throw redirect({ href: `/sign-in${callbackUrl}` });
    }
    case "allow":
      return;
  }
};

export const isSetupInProgress = () =>
  effectRuntime.runPromise(setupLockFileExists);

export const isRoninDojoUpgradeInProgress = () =>
  effectRuntime.runPromise(roninDojoUpgradeLockFileExists);

export const isUserUnauthenticated = async () => {
  const isInitialized = await effectRuntime.runPromise(roninUiInitFileExists);

  if (!isInitialized) {
    throw redirect({ to: "/setup" });
  }

  const isVerified = await effectRuntime.runPromise(
    getSessionCookie.pipe(Effect.flatMap(verifySession)),
  );

  if (isVerified) {
    throw redirect({ to: "/overview" });
  }
};
