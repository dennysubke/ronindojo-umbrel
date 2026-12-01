import { Effect } from "effect";
import { ValidationError } from "@/lib/effect/form-validator.server";
import { matchesPassword } from "@/lib/umbrel/password.server";

export const verifyUserPassword = (password: string) =>
  Effect.promise(() => matchesPassword(password)).pipe(
    Effect.flatMap((ok) =>
      ok
        ? Effect.void
        : Effect.fail(
            new ValidationError({
              errors: { password: "Invalid RoninDojo app password" },
            }),
          ),
    ),
  );
