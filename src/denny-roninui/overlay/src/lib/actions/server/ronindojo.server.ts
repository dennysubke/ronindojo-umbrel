import { actionError, type ActionResult } from "@/lib/actions/action-result";
import type { PasswordSchema } from "../forms/password";

function useAppSettings() {
  return Promise.resolve(
    actionError({
      form: "Select the service in the settings of your Umbrel app.",
    }),
  );
}
export const setBtcRpcExplorerAction = useAppSettings;
export const setMempoolSpaceAction = useAppSettings;
export const setElectrsAction = useAppSettings;
export const setFulcrumAction = useAppSettings;
export function switchBlockExplorerAction(
  _type: "BTC-RPC Explorer" | "Mempool Space",
) {
  return useAppSettings();
}
export function switchElectrumServerAndUpgradeDojoAction(
  _type: "Electrs" | "Fulcrum",
) {
  return useAppSettings();
}
export function upgradeRoninDojoAction(
  _input: typeof PasswordSchema.Type,
): Promise<
  ActionResult<{ form?: string; password?: string }, { redirectTo: string }>
> {
  return Promise.resolve(
    actionError({ form: "Use the software update control in System." }),
  );
}
