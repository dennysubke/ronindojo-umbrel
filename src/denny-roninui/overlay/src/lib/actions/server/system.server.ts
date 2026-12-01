import {
  actionError,
  type ActionResult,
  type FormErrors,
} from "@/lib/actions/action-result";
import type { PasswordSchema } from "../forms/password";

type Result<T = never> = ActionResult<FormErrors<"password" | "form">, T>;
export type DebugScriptResult = { output: string };

// Legacy server function IDs can still be requested by stale tabs. Host actions
// are authorized and confirmed by umbrelOS, never by a container-local shell.
function useSystemControls(
  _input: typeof PasswordSchema.Type,
): Promise<Result> {
  return Promise.resolve(
    actionError({
      form: "Open System to manage this device through umbrelOS.",
    }),
  );
}
export const rebootSystem = useSystemControls;
export const shutdownSystem = useSystemControls;
export const restartTor = useSystemControls;
export const eraseAndResyncFulcrum = useSystemControls;
export const eraseAndResyncElectrs = useSystemControls;
export const eraseAndResyncBitcoin = useSystemControls;
export const eraseAndResyncDojoTracker = useSystemControls;
export function runDebugScript(
  _input: typeof PasswordSchema.Type,
): Promise<Result<DebugScriptResult>> {
  return Promise.resolve(
    actionError({ form: "Open Logs for the selected Umbrel service." }),
  );
}
export function pruneDockerCache(): Promise<void> {
  return Promise.reject(new Error("Host storage is managed by umbrelOS."));
}
