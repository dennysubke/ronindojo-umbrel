import { type SubmitEvent, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldContent } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { isActionError, isActionSuccess } from "@/lib/actions/action-result";
import { handleSignIn } from "@/lib/actions/auth";
import { sseStore } from "@/lib/sse-store";
import { useServerAction } from "@/lib/use-server-action";

type SignInFormProps = {
  callbackUrl?: string;
};

export function SignInForm({ callbackUrl }: SignInFormProps) {
  const [state, action, isPending] = useServerAction(handleSignIn, null);
  const errors = isActionError(state) ? state.errors : undefined;
  useEffect(() => {
    if (isActionSuccess(state) && state.data?.redirectTo) {
      window.location.replace(state.data.redirectTo);
    }
  }, [state]);

  useEffect(() => {
    sseStore.disconnect();
  }, []);

  const handleSubmit = useCallback(
    (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      action(new FormData(e.currentTarget));
    },
    [action],
  );

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <Card className="w-full border-primary/50 bg-black px-6 py-8 md:px-10 md:py-12">
        <CardHeader className="mb-6 items-center p-0 text-center">
          <CardTitle className="font-heading text-4xl text-white">
            Sign In
          </CardTitle>
          <CardDescription className="sr-only">
            Enter your password to sign in to your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6 p-0">
          <form
            method="post"
            onSubmit={handleSubmit}
            className="mx-auto flex w-full max-w-sm flex-col gap-6"
            autoComplete="off"
          >
            {callbackUrl && (
              <input type="hidden" name="callbackUrl" value={callbackUrl} />
            )}
            <Field>
              <FieldContent>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Password"
                  required
                  autoFocus
                  disabled={isPending}
                  className="h-12 border-white/20 bg-white/10 pr-10 text-white placeholder:text-muted-foreground/50 focus-visible:border-primary/50"
                />
                {errors?.password && (
                  <p className="mt-2 text-center text-sm font-medium text-destructive">
                    {errors.password}
                  </p>
                )}
              </FieldContent>
            </Field>
            <div className="flex items-center justify-between">
              <Label
                htmlFor="rememberMe"
                className="cursor-pointer text-sm text-muted-foreground transition-colors hover:text-white"
              >
                Remember me for one day
              </Label>
              <Switch id="rememberMe" name="rememberMe" disabled={isPending} />
            </div>
            <Button
              type="submit"
              variant="outline"
              className="h-12 border-primary/50 text-primary hover:bg-primary hover:text-white"
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Spinner />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </Button>
          </form>
          <p className="text-center text-sm text-muted-foreground">
            Use your RoninDojo app password, available in the Umbrel app menu.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
