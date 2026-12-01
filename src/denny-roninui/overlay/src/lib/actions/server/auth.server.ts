import {
  actionError,
  actionSuccess,
  type ActionResult,
  type FormErrors,
} from "@/lib/actions/action-result";
import type {
  ChangePasswordSchema,
  SetupPasswordSchema,
  SignInSchema,
} from "@/lib/actions/forms/auth";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { createSession, deleteSession } from "@/lib/effect/session.server";
import {
  changePassword,
  matchesPassword,
  sessionIdentity,
} from "@/lib/umbrel/password.server";
import { safeCallbackUrl } from "./safe-callback-url.server";

export async function handleSignIn(input: typeof SignInSchema.Type) {
  const identity = await sessionIdentity();
  if (!(await matchesPassword(input.password)))
    return actionError({ password: "Invalid RoninDojo app password" });
  await effectRuntime.runPromise(createSession(identity, input.rememberMe));
  return actionSuccess({ redirectTo: safeCallbackUrl(input.callbackUrl) });
}

export async function handleSignOut() {
  await effectRuntime.runPromise(deleteSession);
  return actionSuccess({ redirectTo: "/sign-in" });
}

export async function handleChangePassword(
  input: typeof ChangePasswordSchema.Type,
) {
  if (!(await changePassword(input.password, input.newPassword))) {
    return actionError({
      password: "Check the current password and try again.",
    });
  }
  await effectRuntime.runPromise(createSession(await sessionIdentity()));
  return actionSuccess();
}

export function handleSetupPassword(
  _input: typeof SetupPasswordSchema.Type,
): Promise<
  ActionResult<
    FormErrors<"password" | "newPassword" | "confirmPassword" | "form">,
    { redirectTo: string }
  >
> {
  return Promise.resolve(
    actionError({
      form: "Use the app password from the Umbrel app menu to sign in.",
    }),
  );
}
