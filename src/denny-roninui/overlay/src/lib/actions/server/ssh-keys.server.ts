import {
  actionError,
  type ActionState,
  type FormErrors,
} from "@/lib/actions/action-result";
import type { SshPublicKeySchema } from "../forms/ssh-keys";

function manageSshInUmbrel(
  _input: typeof SshPublicKeySchema.Type,
): Promise<ActionState<FormErrors<"publicKey" | "form">>> {
  return Promise.resolve(
    actionError({ form: "Manage SSH access in umbrelOS." }),
  );
}
export const addSshPublicKeyAction = manageSshInUmbrel;
export const removeSshPublicKeyAction = manageSshInUmbrel;
