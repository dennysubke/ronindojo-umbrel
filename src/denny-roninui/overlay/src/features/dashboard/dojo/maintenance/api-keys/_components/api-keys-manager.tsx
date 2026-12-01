import {
  Check,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  QrCode,
  Trash2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  type SubmitEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  type ActionState,
  type FormErrors,
  isActionError,
  isActionSuccess,
} from "@/lib/actions/action-result";
import {
  createApiKeyAction,
  deleteApiKeyAction,
  updateApiKeyAction,
} from "@/lib/actions/dojo";
import { copyText } from "@/lib/copy-text";
import type {
  DojoApiKey,
  DojoPairingPayload,
} from "@/lib/effect/dojo-api/dojo-api-schema";
import { useServerAction } from "@/lib/use-server-action";

type ApiKeyErrors = FormErrors<
  "apikey" | "label" | "expiresAt" | "active" | "form"
>;

const initialActionState: ActionState<ApiKeyErrors> = null;
const pad = (value: number) => value.toString().padStart(2, "0");

const toDateTimeLocal = (value: Date) =>
  `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
};

const getDefaultExpiration = () => {
  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + 1);
  return toDateTimeLocal(expiration);
};

const getKeyStatus = (apiKey: DojoApiKey) => {
  if (new Date(apiKey.expiresAt).getTime() <= Date.now()) {
    return { label: "Expired", variant: "destructive" as const };
  }

  if (!apiKey.active) {
    return { label: "Disabled", variant: "secondary" as const };
  }

  return { label: "Active", variant: "default" as const };
};

function CreateApiKeyDialog() {
  const [open, setOpen] = useState(false);
  const [expirationLimits, setExpirationLimits] = useState<{
    min: string;
    defaultValue: string;
  } | null>(null);
  const [state, action, isPending] = useServerAction(
    createApiKeyAction,
    initialActionState,
  );
  const errors = isActionError(state) ? state.errors : undefined;

  const handleSubmit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = await action(new FormData(event.currentTarget));
      if (isActionSuccess(result)) {
        setOpen(false);
        toast.success("API key created");
      }
    },
    [action],
  );

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    if (nextOpen) {
      setExpirationLimits({
        min: toDateTimeLocal(new Date()),
        defaultValue: getDefaultExpiration(),
      });
    }
    setOpen(nextOpen);
  }, []);

  useEffect(() => {
    if (!isPending && errors?.form) {
      toast.error(errors.form);
    }
  }, [errors?.form, isPending]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button />}>
        <Plus data-icon="inline-start" />
        New API key
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create API key</DialogTitle>
          <DialogDescription>
            Create a credential for a wallet or service connected to this Dojo.
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          className="flex flex-col gap-6"
          onSubmit={handleSubmit}
        >
          <FieldGroup>
            <Field data-invalid={Boolean(errors?.label)}>
              <FieldLabel htmlFor="new-api-key-label">Label</FieldLabel>
              <Input
                id="new-api-key-label"
                name="label"
                maxLength={30}
                required
                disabled={isPending}
                aria-invalid={Boolean(errors?.label)}
              />
              <FieldDescription>
                Use a recognizable name, up to 30 characters.
              </FieldDescription>
              <FieldError>{errors?.label}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors?.expiresAt)}>
              <FieldLabel htmlFor="new-api-key-expiration">
                Expiration
              </FieldLabel>
              <Input
                id="new-api-key-expiration"
                name="expiresAt"
                type="datetime-local"
                min={expirationLimits?.min}
                defaultValue={expirationLimits?.defaultValue}
                required
                disabled={isPending}
                aria-invalid={Boolean(errors?.expiresAt)}
              />
              <FieldError>{errors?.expiresAt}</FieldError>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" />}
              disabled={isPending}
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Creating...
                </>
              ) : (
                "Create key"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditApiKeyDialog({ apiKey }: { apiKey: DojoApiKey }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(apiKey.active);
  const [state, action, isPending] = useServerAction(
    updateApiKeyAction,
    initialActionState,
  );
  const errors = isActionError(state) ? state.errors : undefined;

  const handleSubmit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = await action(new FormData(event.currentTarget));
      if (isActionSuccess(result)) {
        setOpen(false);
        toast.success("API key updated");
      }
    },
    [action],
  );

  useEffect(() => {
    if (!isPending && errors?.form) {
      toast.error(errors.form);
    }
  }, [errors?.form, isPending]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Edit ${apiKey.label}`}
          />
        }
      >
        <Pencil />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit API key</DialogTitle>
          <DialogDescription>
            Change the label, expiration, or access state for this credential.
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          className="flex flex-col gap-6"
          onSubmit={handleSubmit}
        >
          <input type="hidden" name="apikey" value={apiKey.apikey} />
          <input type="hidden" name="active" value={active.toString()} />
          <FieldGroup>
            <Field data-invalid={Boolean(errors?.label)}>
              <FieldLabel htmlFor={`api-key-label-${apiKey.apikeyID}`}>
                Label
              </FieldLabel>
              <Input
                id={`api-key-label-${apiKey.apikeyID}`}
                name="label"
                defaultValue={apiKey.label}
                maxLength={30}
                required
                disabled={isPending}
                aria-invalid={Boolean(errors?.label)}
              />
              <FieldError>{errors?.label}</FieldError>
            </Field>
            <Field data-invalid={Boolean(errors?.expiresAt)}>
              <FieldLabel htmlFor={`api-key-expiration-${apiKey.apikeyID}`}>
                Expiration
              </FieldLabel>
              <Input
                id={`api-key-expiration-${apiKey.apikeyID}`}
                name="expiresAt"
                type="datetime-local"
                defaultValue={toDateTimeLocal(new Date(apiKey.expiresAt))}
                required
                disabled={isPending}
                aria-invalid={Boolean(errors?.expiresAt)}
              />
              <FieldError>{errors?.expiresAt}</FieldError>
            </Field>
            <Field orientation="horizontal">
              <FieldLabel htmlFor={`api-key-active-${apiKey.apikeyID}`}>
                <span className="flex flex-col gap-1">
                  <span>Active</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Disable the key without deleting it.
                  </span>
                </span>
              </FieldLabel>
              <Switch
                id={`api-key-active-${apiKey.apikeyID}`}
                checked={active}
                onCheckedChange={setActive}
                disabled={isPending}
                aria-label="API key active"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" />}
              disabled={isPending}
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Saving...
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ApiKeyPairingDialog({
  apiKey,
  pairingPayload,
}: {
  apiKey: DojoApiKey;
  pairingPayload: DojoPairingPayload | null;
}) {
  const payload = pairingPayload
    ? {
        ...pairingPayload,
        pairing: { ...pairingPayload.pairing, apikey: apiKey.apikey },
      }
    : null;
  const qrValue = payload ? JSON.stringify(payload) : "";
  const formattedPayload = payload ? JSON.stringify(payload, null, 2) : "";

  const copyPairingPayload = useCallback(async () => {
    if (!formattedPayload) {
      return;
    }

    try {
      await copyText(formattedPayload);
      toast.success(`${apiKey.label} pairing payload copied`);
    } catch {
      toast.error("Failed to copy pairing payload");
    }
  }, [apiKey.label, formattedPayload]);

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Show ${apiKey.label} pairing information`}
          />
        }
      >
        <QrCode />
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{apiKey.label}</DialogTitle>
          <DialogDescription>
            Scan this QR code with a compatible wallet to connect it to your
            Dojo.
          </DialogDescription>
        </DialogHeader>
        {payload ? (
          <div className="flex flex-col items-center gap-5">
            <div className="rounded-xl bg-white p-4">
              <QRCodeSVG value={qrValue} size={220} level="H" />
            </div>
            <Textarea
              aria-label={`${apiKey.label} pairing payload`}
              value={formattedPayload}
              readOnly
              rows={8}
              className="min-h-36 resize-none overflow-auto font-mono text-xs [field-sizing:fixed] [overflow-wrap:anywhere]"
            />
          </div>
        ) : (
          <div className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-sidebar-border/60 px-6 text-center text-sm text-muted-foreground">
            Pairing information is currently unavailable.
          </div>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
          <Button
            type="button"
            onClick={copyPairingPayload}
            disabled={!payload}
          >
            <Copy data-icon="inline-start" />
            Copy payload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteApiKeyButton({
  apiKey,
  onDelete,
}: {
  apiKey: DojoApiKey;
  onDelete: (apiKey: DojoApiKey) => void;
}) {
  const handleDelete = useCallback(() => onDelete(apiKey), [apiKey, onDelete]);

  return (
    <Button
      type="button"
      variant="destructive"
      size="icon-sm"
      aria-label={`Delete ${apiKey.label}`}
      onClick={handleDelete}
    >
      <Trash2 />
    </Button>
  );
}

export function ApiKeysManager({
  apiKeys,
  pairingPayload,
}: {
  apiKeys: DojoApiKey[];
  pairingPayload: DojoPairingPayload | null;
}) {
  const [keyToDelete, setKeyToDelete] = useState<DojoApiKey | null>(null);
  const [deleteState, runDeleteAction, isDeletePending] = useServerAction(
    deleteApiKeyAction,
    initialActionState,
  );
  const deleteErrors = isActionError(deleteState)
    ? deleteState.errors
    : undefined;
  const activeCount = useMemo(
    () => apiKeys.filter((key) => getKeyStatus(key).label === "Active").length,
    [apiKeys],
  );
  const expiredCount = useMemo(
    () => apiKeys.filter((key) => getKeyStatus(key).label === "Expired").length,
    [apiKeys],
  );

  useEffect(() => {
    if (!isDeletePending && deleteErrors?.form) {
      toast.error(deleteErrors.form);
    }
  }, [deleteErrors?.form, isDeletePending]);

  const confirmDelete = useCallback(async () => {
    if (!keyToDelete) {
      return;
    }

    const formData = new FormData();
    formData.set("apikey", keyToDelete.apikey);
    const result = await runDeleteAction(formData);
    if (isActionSuccess(result)) {
      setKeyToDelete(null);
      toast.success("API key deleted");
    }
  }, [keyToDelete, runDeleteAction]);

  const handleDeleteOpenChange = useCallback(
    (open: boolean) => {
      if (!open && !isDeletePending) {
        setKeyToDelete(null);
      }
    },
    [isDeletePending],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-sidebar-border/60 bg-background/40 p-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Total
          </p>
          <p className="mt-2 font-heading text-2xl text-foreground">
            {apiKeys.length}
          </p>
        </div>
        <div className="rounded-xl border border-sidebar-border/60 bg-background/40 p-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Active
          </p>
          <p className="mt-2 font-heading text-2xl text-foreground">
            {activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-sidebar-border/60 bg-background/40 p-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Expired
          </p>
          <p className="mt-2 font-heading text-2xl text-foreground">
            {expiredCount}
          </p>
        </div>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-lg text-foreground">Credentials</h2>
        </div>
        <CreateApiKeyDialog />
      </div>

      <div className="overflow-hidden rounded-xl border border-sidebar-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Label</TableHead>
              <TableHead>Pairing</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apiKeys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <KeyRound className="mx-auto mb-3 size-5 text-muted-foreground" />
                  <p className="font-medium text-foreground">No API keys</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create a key to connect a wallet or service.
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              apiKeys.map((apiKey) => {
                const status = getKeyStatus(apiKey);

                return (
                  <TableRow key={apiKey.apikeyID}>
                    <TableCell className="font-medium text-foreground">
                      {apiKey.label}
                    </TableCell>
                    <TableCell>
                      <ApiKeyPairingDialog
                        apiKey={apiKey}
                        pairingPayload={pairingPayload}
                      />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(apiKey.createdAt)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(apiKey.expiresAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>
                        {status.label === "Active" ? <Check /> : null}
                        {status.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <EditApiKeyDialog apiKey={apiKey} />
                        <DeleteApiKeyButton
                          apiKey={apiKey}
                          onDelete={setKeyToDelete}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={keyToDelete !== null}
        onOpenChange={handleDeleteOpenChange}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete API key?</AlertDialogTitle>
            <AlertDialogDescription>
              {keyToDelete?.label ?? "This key"} will immediately lose access to
              your Dojo. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletePending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeletePending}
            >
              {isDeletePending ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Deleting...
                </>
              ) : (
                "Delete key"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
