import { Clipboard, TerminalSquare } from "lucide-react";
import { type SubmitEvent, useCallback, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldContent } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { isActionError, isActionSuccess } from "@/lib/actions/action-result";
import { runDebugScript } from "@/lib/actions/system";
import { copyText } from "@/lib/copy-text";
import { useServerAction } from "@/lib/use-server-action";
import { SurfaceCard, SurfaceHeader } from "../../_components/surface-card";

export function DebugScriptCard() {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const [debugOutput, setDebugOutput] = useState("");
  const [state, action, isPending] = useServerAction(runDebugScript, null);

  const handleSubmit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = await action(new FormData(event.currentTarget));
      const output = isActionSuccess(result) ? result.data?.output : undefined;
      if (output) {
        setDebugOutput(output);
        setPasswordOpen(false);
        setOutputOpen(true);
        toast.success("Debug script completed");
      }
    },
    [action],
  );

  const handleCopyOutput = useCallback(async () => {
    if (!("clipboard" in navigator)) {
      toast.error("Clipboard is unavailable");
      return;
    }

    try {
      await copyText(debugOutput);
      toast.success("Debug output copied");
    } catch {
      toast.error("Failed to copy debug output");
    }
  }, [debugOutput]);

  const errors = isActionError(state) ? state.errors : undefined;

  return (
    <SurfaceCard className="flex h-full flex-col">
      <SurfaceHeader
        title="Debug script"
        description="Collect encrypted support logs and system health output for support troubleshooting."
        icon={<TerminalSquare className="size-4" />}
      />
      <CardContent className="flex-1 border-t border-sidebar-border/60 pt-4">
        <p className="text-sm leading-6 text-muted-foreground">
          Run this before contacting support when node health, Dojo containers,
          or system services need deeper inspection.
        </p>
      </CardContent>
      <CardFooter className="mt-auto border-t border-sidebar-border/60 pt-4">
        <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
          <DialogTrigger
            render={
              <Button type="button" variant="outline" disabled={isPending}>
                {isPending ? (
                  <>
                    <Spinner />
                    Running debug script...
                  </>
                ) : (
                  <>Run debug script</>
                )}
              </Button>
            }
          />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Run debug script</DialogTitle>
              <DialogDescription>
                Enter your password to collect encrypted support logs and
                generate a local health report.
              </DialogDescription>
            </DialogHeader>
            <form method="post" onSubmit={handleSubmit}>
              <Field>
                <Label htmlFor="debug-password">Password</Label>
                <FieldContent>
                  <Input
                    id="debug-password"
                    name="password"
                    type="password"
                    className="bg-background"
                    required
                    disabled={isPending}
                  />
                  {errors?.password && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.password}
                    </p>
                  )}
                  {errors?.form && (
                    <p className="mt-1 whitespace-pre-line text-xs text-destructive">
                      {errors.form}
                    </p>
                  )}
                </FieldContent>
              </Field>
              <DialogFooter className="mt-4">
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Spinner />
                      Running...
                    </>
                  ) : (
                    "Confirm"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={outputOpen} onOpenChange={setOutputOpen}>
          <DialogContent className="grid max-h-[calc(100vh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle>Debug script output</DialogTitle>
              <DialogDescription>
                Copy this output into the support conversation when requested.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              readOnly
              value={debugOutput}
              className="h-[min(60vh,34rem)] resize-none overflow-auto bg-background font-mono text-xs leading-5"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyOutput}
                disabled={!debugOutput}
              >
                <Clipboard data-icon="inline-start" />
                Copy output
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardFooter>
    </SurfaceCard>
  );
}
