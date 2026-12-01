import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CopyIcon } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  useMemo,
  type SubmitEvent,
  useCallback,
  useEffect,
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
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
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
import { Field, FieldContent } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { WalletActivityPanels } from "@/features/dashboard/dmt/_components/wallet-activity-panels";
import { AddressCalculatorDialog } from "@/features/dashboard/dmt/xpub-tool/_components/address-calculator-dialog";
import {
  type ActionState,
  type FormErrors,
  isActionError,
  isActionSuccess,
} from "@/lib/actions/action-result";
import {
  getXpubInfoAction,
  xpubChangeDerivationAction,
  xpubDeleteAction,
  xpubImportAction,
  xpubImportStatusAction,
  xpubRescanAction,
} from "@/lib/actions/dojo";
import { formatXpubDescriptor } from "@/lib/bitcoin/xpub-address";
import { copyText } from "@/lib/copy-text";
import {
  DEFAULT_XPUB_RESCAN_GAP,
  DEFAULT_XPUB_RESCAN_START_INDEX,
} from "@/lib/dojo-xpub-rescan-defaults";
import type {
  DojoWalletSchema,
  DojoXpubDeleteSchema,
  DojoXpubImportSchema,
  DojoXpubImportStatusSchema,
  DojoXpubInfoSchema,
  DojoXpubRescanSchema,
} from "@/lib/effect/dojo-api/dojo-api-schema";
import { usePathname, useRouter } from "@/lib/navigation";
import { useServerAction } from "@/lib/use-server-action";
import { formatBtc } from "@/lib/utils";

type XpubInfoData = {
  xpubInfo: typeof DojoXpubInfoSchema.Type;
  walletInfo: typeof DojoWalletSchema.Type | null;
  requestedXpub: string;
};
type XpubInfoErrors = FormErrors<"xpub" | "form">;
type XpubImportErrors = FormErrors<"xpub" | "form">;
type XpubDerivationChangeErrors = FormErrors<"xpub" | "derivation" | "form">;
type XpubImportStatusErrors = FormErrors<"xpub" | "form">;
type XpubRescanErrors = FormErrors<"xpub" | "startidx" | "gap" | "form">;
type XpubDeleteErrors = FormErrors<"xpub" | "form">;
type DerivationOption = "BIP44" | "BIP49" | "BIP84";
type XpubInfoState = ActionState<XpubInfoErrors, XpubInfoData>;
type XpubJobKind = "derivation-change" | "import" | "rescan";
const DERIVATION_OPTIONS: DerivationOption[] = ["BIP44", "BIP49", "BIP84"];
const initialImportState: ActionState<
  XpubImportErrors,
  typeof DojoXpubImportSchema.Type
> = null;
const initialDerivationChangeState: ActionState<
  XpubDerivationChangeErrors,
  typeof DojoXpubImportSchema.Type
> = null;
const initialImportStatusState: ActionState<
  XpubImportStatusErrors,
  typeof DojoXpubImportStatusSchema.Type
> = null;
const initialRescanState: ActionState<
  XpubRescanErrors,
  typeof DojoXpubRescanSchema.Type
> = null;
const initialDeleteState: ActionState<
  XpubDeleteErrors,
  typeof DojoXpubDeleteSchema.Type
> = null;
const xpubInfoAction = getXpubInfoAction as (
  formData: FormData,
) => Promise<XpubInfoState>;
const importInfoAction = xpubImportAction as (
  formData: FormData,
) => Promise<ActionState<XpubImportErrors, typeof DojoXpubImportSchema.Type>>;
const changeDerivationInfoAction = xpubChangeDerivationAction as (
  formData: FormData,
) => Promise<
  ActionState<XpubDerivationChangeErrors, typeof DojoXpubImportSchema.Type>
>;
const importStatusInfoAction = xpubImportStatusAction as (
  formData: FormData,
) => Promise<
  ActionState<XpubImportStatusErrors, typeof DojoXpubImportStatusSchema.Type>
>;
const rescanInfoAction = xpubRescanAction as (
  formData: FormData,
) => Promise<ActionState<XpubRescanErrors, typeof DojoXpubRescanSchema.Type>>;
const deleteInfoAction = xpubDeleteAction as (
  formData: FormData,
) => Promise<ActionState<XpubDeleteErrors, typeof DojoXpubDeleteSchema.Type>>;

type Props = {
  initialXpub?: string;
  initialState: XpubInfoState;
};

export function XpubInfoForm({ initialXpub, initialState }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, action, isPending] = useServerAction(
    xpubInfoAction,
    initialState,
  );
  const [importState, importAction, isImporting] = useServerAction(
    importInfoAction,
    initialImportState,
  );
  const [derivationChangeState, derivationChangeAction, isChangingDerivation] =
    useServerAction(changeDerivationInfoAction, initialDerivationChangeState);
  const [rescanState, rescanAction, isRescanning] = useServerAction(
    rescanInfoAction,
    initialRescanState,
  );
  const [deleteState, deleteAction, isDeleting] = useServerAction(
    deleteInfoAction,
    initialDeleteState,
  );
  const [activeJob, setActiveJob] = useState<XpubJobKind | null>(null);
  const [isStatusPolling, setIsStatusPolling] = useState(false);
  const [hasSeenJobInProgress, setHasSeenJobInProgress] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDerivationDialogOpen, setIsDerivationDialogOpen] = useState(false);
  const [isRescanDialogOpen, setIsRescanDialogOpen] = useState(false);
  const [selectedDerivation, setSelectedDerivation] =
    useState<DerivationOption>("BIP44");
  const [previousDerivation, setPreviousDerivation] = useState<string | null>(
    null,
  );

  const errors = isActionError(state) ? state.errors : undefined;
  const importErrors = isActionError(importState)
    ? importState.errors
    : undefined;
  const derivationChangeErrors = isActionError(derivationChangeState)
    ? derivationChangeState.errors
    : undefined;
  const rescanErrors = isActionError(rescanState)
    ? rescanState.errors
    : undefined;
  const deleteErrors = isActionError(deleteState)
    ? deleteState.errors
    : undefined;
  const success = isActionSuccess(state);
  const data = success ? state.data : undefined;
  const xpubInfo = data?.xpubInfo;
  const walletInfo = data?.walletInfo;
  const currentDerivation = xpubInfo?.tracked ? xpubInfo.derivation : null;
  if (currentDerivation !== previousDerivation) {
    setPreviousDerivation(currentDerivation);
    if (currentDerivation !== null) {
      setSelectedDerivation(getDerivationOption(currentDerivation));
    }
  }
  const descriptor = xpubInfo?.tracked
    ? formatXpubDescriptor(
        xpubInfo.xpub,
        getDerivationOption(xpubInfo.derivation),
      )
    : null;
  const importXpub = data?.requestedXpub ?? xpubInfo?.xpub;
  const queryClient = useQueryClient();
  const statusXpub = activeJob === "import" ? importXpub : xpubInfo?.xpub;
  const statusQuery = useQuery({
    queryKey: ["xpub-import-status", statusXpub],
    queryFn: async ({ signal }) => {
      const result = await importStatusInfoAction(
        createXpubFormData(statusXpub ?? ""),
      );
      if (signal.aborted || !xpubInfo?.xpub) {
        return result;
      }

      if (isActionError(result)) {
        if (result.errors.form && (activeJob || isStatusPolling)) {
          setActiveJob(null);
          setHasSeenJobInProgress(false);
          setIsStatusPolling(false);
          toast.error(result.errors.form);
        }
        return result;
      }

      if (!isActionSuccess(result)) {
        return result;
      }

      const statusData = result.data?.data;
      if (statusData?.import_in_progress) {
        // Keep the user's action while Dojo moves through its internal phases.
        setActiveJob(
          (currentJob) =>
            currentJob ?? (xpubInfo.tracked ? statusData.status : "import"),
        );
        setIsStatusPolling(true);
        setHasSeenJobInProgress(true);
      } else if (activeJob || hasSeenJobInProgress) {
        setIsStatusPolling(false);
        setHasSeenJobInProgress(false);
        setActiveJob(null);

        if (activeJob === "import") {
          toast.success("XPUB import finished");
        }
        if (activeJob === "rescan") {
          toast.success("XPUB rescan finished");
        }
        if (activeJob === "derivation-change") {
          toast.success("XPUB derivation change finished");
        }

        action(createXpubFormData(xpubInfo.xpub));
        router.refresh();
      }
      return result;
    },
    enabled: Boolean(statusXpub),
    refetchInterval: isStatusPolling ? 2000 : false,
    staleTime: 0,
  });
  const importStatusState = statusQuery.data ?? initialImportStatusState;
  const isCheckingImportStatus = statusQuery.isFetching;
  const importStatusErrors = isActionError(importStatusState)
    ? importStatusState.errors
    : undefined;
  const utxos = useMemo(
    () => (xpubInfo?.tracked ? (walletInfo?.unspent_outputs ?? []) : []),
    [xpubInfo?.tracked, walletInfo?.unspent_outputs],
  );
  const walletTxs = useMemo(
    () => (xpubInfo?.tracked ? (walletInfo?.txs ?? []) : []),
    [xpubInfo?.tracked, walletInfo?.txs],
  );
  const importStatusResult = isActionSuccess(importStatusState)
    ? importStatusState.data
    : undefined;
  const importStatusData = importStatusResult
    ? importStatusResult.data
    : undefined;
  const remoteJobHits = importStatusData?.import_in_progress
    ? importStatusData.hits
    : null;
  const isJobRunning = importStatusData?.import_in_progress ?? false;
  const isJobBusy =
    isImporting ||
    isChangingDerivation ||
    isRescanning ||
    isDeleting ||
    isCheckingImportStatus ||
    isStatusPolling ||
    isJobRunning;
  const isImportStatusPending = isCheckingImportStatus || isStatusPolling;

  const startStatusPolling = useCallback(
    (job: XpubJobKind, xpub: string, message: string) => {
      setActiveJob(job);
      setHasSeenJobInProgress(false);
      setIsStatusPolling(true);
      toast.success(message);

      queryClient.invalidateQueries({
        queryKey: ["xpub-import-status", xpub],
      });
    },
    [queryClient],
  );

  const handleSubmit = useCallback(
    (e: SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      const xpub = formData.get("xpub");

      if (typeof xpub === "string" && xpub) {
        const params = new URLSearchParams();
        params.set("xpub", xpub);
        router.replace(`${pathname}?${params.toString()}`);
      }

      action(formData);
    },
    [action, pathname, router],
  );

  const handleReset = useCallback(() => {
    setActiveJob(null);
    setHasSeenJobInProgress(false);
    setIsStatusPolling(false);
    setIsDeleteDialogOpen(false);
    setIsDerivationDialogOpen(false);
    setIsRescanDialogOpen(false);
    router.replace(pathname);
    router.refresh();
  }, [pathname, router]);

  const handleOpenDerivationDialog = useCallback(() => {
    setSelectedDerivation(getDerivationOption(xpubInfo?.derivation));
    setIsDerivationDialogOpen(true);
  }, [xpubInfo?.derivation]);

  const handleConfirmDerivationChange = useCallback(async () => {
    if (!xpubInfo?.xpub) {
      return;
    }

    const formData = createXpubFormData(xpubInfo.xpub);
    formData.set("derivation", selectedDerivation);

    setIsDerivationDialogOpen(false);
    const result = await derivationChangeAction(formData);
    if (isActionSuccess(result)) {
      startStatusPolling(
        "derivation-change",
        xpubInfo.xpub,
        "XPUB derivation change started",
      );
    }
  }, [
    derivationChangeAction,
    selectedDerivation,
    startStatusPolling,
    xpubInfo,
  ]);

  const handleConfirmDelete = useCallback(async () => {
    if (!xpubInfo?.xpub) {
      return;
    }

    setIsDeleteDialogOpen(false);
    const result = await deleteAction(createXpubFormData(xpubInfo.xpub));
    if (isActionSuccess(result)) {
      toast.success("XPUB deleted");
      handleReset();
    }
  }, [deleteAction, handleReset, xpubInfo]);

  const handleCopyDescriptor = useCallback(async () => {
    if (!descriptor) {
      return;
    }

    try {
      await copyText(descriptor);
      toast.success("Descriptor copied to clipboard");
    } catch (error) {
      console.error("Failed to copy descriptor:", error);
      toast.error("Failed to copy descriptor.");
    }
  }, [descriptor]);

  useEffect(() => {
    if (!isDeleting && deleteErrors?.form) {
      toast.error(deleteErrors.form);
    }
  }, [deleteErrors?.form, isDeleting]);

  useEffect(() => {
    if (!isChangingDerivation && derivationChangeErrors?.form) {
      toast.error(derivationChangeErrors.form);
    }
  }, [derivationChangeErrors?.form, isChangingDerivation]);

  const handleImportSubmit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const result = await importAction(new FormData(event.currentTarget));
      if (isActionSuccess(result) && importXpub) {
        startStatusPolling("import", importXpub, "XPUB import started");
      }
    },
    [importAction, importXpub, startStatusPolling],
  );

  const handleRescanSubmit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!xpubInfo) return;
      const result = await rescanAction(new FormData(event.currentTarget));
      if (isActionSuccess(result)) {
        setIsRescanDialogOpen(false);
        startStatusPolling("rescan", xpubInfo.xpub, "XPUB rescan started");
      }
    },
    [rescanAction, startStatusPolling, xpubInfo],
  );

  const handleOpenDeleteDialog = useCallback(
    () => setIsDeleteDialogOpen(true),
    [],
  );

  const handleDerivationChange = useCallback((value: string | null) => {
    if (isDerivationOption(value)) {
      setSelectedDerivation(value);
    }
  }, []);

  return (
    <div className="space-y-6">
      <form method="post" onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <Field className="w-full">
            <Label htmlFor="xpub">XPUB</Label>
            <FieldContent>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <Input
                  id="xpub"
                  name="xpub"
                  placeholder="Enter an XPUB"
                  className="font-mono"
                  required
                  disabled={isPending}
                  defaultValue={initialXpub ?? ""}
                />
                <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
                  {data ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full md:w-auto"
                      onClick={handleReset}
                    >
                      Check another
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      disabled={isPending}
                      className="w-full md:w-auto"
                    >
                      {isPending ? (
                        <>
                          <Spinner />
                          Fetching XPUB info...
                        </>
                      ) : (
                        "Get XPUB Info"
                      )}
                    </Button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs">
                <span className="text-destructive">{errors?.xpub}</span>
                <span className="text-destructive">{errors?.form}</span>
              </p>
            </FieldContent>
          </Field>
        </CardContent>
        <CardFooter className="border-t mt-4" />
      </form>

      {xpubInfo && (
        <CardContent className="space-y-6 border-t pt-6">
          {!xpubInfo.tracked ? (
            <div className="rounded-lg border p-6 space-y-4">
              <p className="text-sm">
                This XPUB isn&apos;t tracked by your Dojo.
              </p>
              <p className="text-sm">
                Do you want to import{" "}
                <span className="text-primary font-mono break-all">
                  {importXpub ?? xpubInfo.xpub}
                </span>{" "}
                and track its activity?
              </p>
              <form
                method="post"
                className="space-y-3"
                onSubmit={handleImportSubmit}
              >
                <input
                  type="hidden"
                  name="xpub"
                  value={importXpub ?? xpubInfo.xpub}
                />
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={isJobBusy}
                >
                  {isImporting ? (
                    <>
                      <Spinner />
                      Starting XPUB import...
                    </>
                  ) : isJobRunning ? (
                    <>
                      <Spinner />
                      Importing XPUB...
                    </>
                  ) : isImportStatusPending ? (
                    <>
                      <Spinner />
                      Checking import status...
                    </>
                  ) : (
                    "Import XPUB"
                  )}
                </Button>
              </form>
              {isJobRunning ? (
                <p className="text-xs text-muted-foreground">
                  Import in progress: {remoteJobHits} hits. This page will
                  refresh automatically when it finishes.
                </p>
              ) : activeJob === "import" && isImportStatusPending ? (
                <p className="text-xs text-muted-foreground">
                  Waiting for Dojo to report XPUB import progress.
                </p>
              ) : null}
              {importErrors?.form && (
                <p className="text-xs text-destructive">{importErrors.form}</p>
              )}
              {importStatusErrors?.form && (
                <p className="text-xs text-destructive">
                  {importStatusErrors.form}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide">
                    General Info
                  </h3>
                  <div className="space-y-3">
                    <InfoItem
                      label="Balance"
                      value={`${formatBtc(xpubInfo.balance)} BTC (${xpubInfo.balance} sats)`}
                    />
                    <InfoItem
                      label="Number of txs"
                      value={xpubInfo.n_tx.toString()}
                    />
                    <InfoItem
                      label="Unused (external)"
                      value={xpubInfo.unused.external.toString()}
                    />
                    <InfoItem
                      label="Unused (internal)"
                      value={xpubInfo.unused.internal.toString()}
                    />
                    <InfoItem
                      label="Derived (external)"
                      value={xpubInfo.derived.external.toString()}
                    />
                    <InfoItem
                      label="Derived (internal)"
                      value={xpubInfo.derived.internal.toString()}
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Dialog>
                      <DialogTrigger
                        render={
                          <Button
                            type="button"
                            variant="destructive"
                            className="w-1/2"
                          >
                            Show QR
                          </Button>
                        }
                      />
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle>XPUB and descriptor</DialogTitle>
                          <DialogDescription>
                            Scan the XPUB QR code or copy its descriptor.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="flex min-w-0 w-full flex-col items-center gap-6 py-4">
                          <div className="bg-white p-4 rounded-xl">
                            <QRCodeSVG
                              value={xpubInfo.xpub}
                              size={200}
                              level="H"
                            />
                          </div>
                          <div className="flex min-w-0 w-full flex-col gap-2">
                            <Label htmlFor="xpub-descriptor">Descriptor</Label>
                            <InputGroup>
                              <InputGroupTextarea
                                id="xpub-descriptor"
                                value={descriptor ?? ""}
                                readOnly
                                rows={4}
                                className="min-w-0 max-w-full font-mono text-xs [field-sizing:fixed] [overflow-wrap:anywhere]"
                              />
                              <InputGroupAddon align="inline-end">
                                <InputGroupButton
                                  size="icon-sm"
                                  onClick={handleCopyDescriptor}
                                  aria-label="Copy descriptor"
                                >
                                  <CopyIcon />
                                </InputGroupButton>
                              </InputGroupAddon>
                            </InputGroup>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                    <AddressCalculatorDialog
                      xpub={xpubInfo.xpub}
                      derivation={xpubInfo.derivation}
                      defaultExternalIndex={xpubInfo.unused.external}
                      defaultInternalIndex={xpubInfo.unused.internal}
                    />
                  </div>
                </div>

                <div className="rounded-lg border p-4 space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide">
                    Derivation Info
                  </h3>
                  <div className="space-y-3">
                    <InfoItem
                      label="Derivation"
                      value={xpubInfo.derivation}
                      className="font-mono break-all"
                    />
                    <InfoItem
                      label="Account"
                      value={xpubInfo.account.toString()}
                    />
                    <InfoItem label="Depth" value={xpubInfo.depth.toString()} />
                    <InfoItem
                      label="Created"
                      value={xpubInfo.created || "N/A"}
                      className="font-mono break-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:max-w-sm lg:max-w-none lg:grid-cols-3">
                <Dialog
                  open={isRescanDialogOpen}
                  onOpenChange={setIsRescanDialogOpen}
                >
                  <DialogTrigger
                    render={
                      <Button
                        type="button"
                        className="w-full"
                        disabled={isJobBusy}
                      />
                    }
                  >
                    {isRescanning ? (
                      <>
                        <Spinner />
                        Rescanning XPUB...
                      </>
                    ) : activeJob === "rescan" && isJobRunning ? (
                      <>
                        <Spinner />
                        Rescanning XPUB...
                      </>
                    ) : isCheckingImportStatus ||
                      (activeJob === "rescan" && isStatusPolling) ? (
                      <>
                        <Spinner />
                        Checking rescan status...
                      </>
                    ) : (
                      "Rescan XPUB"
                    )}
                  </DialogTrigger>
                  <DialogContent>
                    <form
                      method="post"
                      className="flex flex-col gap-6"
                      onSubmit={handleRescanSubmit}
                    >
                      <DialogHeader>
                        <DialogTitle>Rescan XPUB</DialogTitle>
                        <DialogDescription>
                          Set the starting address index and lookup gap for this
                          XPUB rescan.
                        </DialogDescription>
                      </DialogHeader>
                      <input type="hidden" name="xpub" value={xpubInfo.xpub} />
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field data-invalid={!!rescanErrors?.startidx}>
                          <Label htmlFor="xpub-rescan-startidx">
                            Start index
                          </Label>
                          <FieldContent>
                            <Input
                              id="xpub-rescan-startidx"
                              name="startidx"
                              type="number"
                              min="0"
                              required
                              disabled={isJobBusy}
                              defaultValue={DEFAULT_XPUB_RESCAN_START_INDEX}
                              aria-invalid={!!rescanErrors?.startidx}
                            />
                            {rescanErrors?.startidx && (
                              <p className="text-xs text-destructive">
                                {rescanErrors.startidx}
                              </p>
                            )}
                          </FieldContent>
                        </Field>
                        <Field data-invalid={!!rescanErrors?.gap}>
                          <Label htmlFor="xpub-rescan-gap">Rescan gap</Label>
                          <FieldContent>
                            <Input
                              id="xpub-rescan-gap"
                              name="gap"
                              type="number"
                              min="1"
                              required
                              disabled={isJobBusy}
                              defaultValue={DEFAULT_XPUB_RESCAN_GAP}
                              aria-invalid={!!rescanErrors?.gap}
                            />
                            {rescanErrors?.gap && (
                              <p className="text-xs text-destructive">
                                {rescanErrors.gap}
                              </p>
                            )}
                          </FieldContent>
                        </Field>
                      </div>
                      {rescanErrors?.form && (
                        <p className="text-xs text-destructive">
                          {rescanErrors.form}
                        </p>
                      )}
                      <DialogFooter>
                        <DialogClose
                          render={
                            <Button type="button" variant="outline">
                              Cancel
                            </Button>
                          }
                        />
                        <Button type="submit" disabled={isJobBusy}>
                          {isRescanning ? (
                            <>
                              <Spinner />
                              Starting rescan...
                            </>
                          ) : (
                            "Start rescan"
                          )}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={isJobBusy}
                  onClick={handleOpenDerivationDialog}
                >
                  {isChangingDerivation ||
                  (activeJob === "derivation-change" &&
                    isImportStatusPending) ? (
                    <>
                      <Spinner />
                      Changing derivation...
                    </>
                  ) : (
                    "Change XPUB Derivation"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full"
                  disabled={isJobBusy}
                  onClick={handleOpenDeleteDialog}
                >
                  {isDeleting ? (
                    <>
                      <Spinner />
                      Deleting XPUB...
                    </>
                  ) : (
                    "Delete XPUB"
                  )}
                </Button>
                {activeJob === "rescan" && isJobRunning ? (
                  <p className="text-xs text-muted-foreground lg:col-span-3">
                    Rescan in progress: {remoteJobHits} hits. This page will
                    refresh automatically when it finishes.
                  </p>
                ) : activeJob === "rescan" && isImportStatusPending ? (
                  <p className="text-xs text-muted-foreground lg:col-span-3">
                    Waiting for Dojo to report XPUB rescan progress.
                  </p>
                ) : activeJob === "derivation-change" && isJobRunning ? (
                  <p className="text-xs text-muted-foreground lg:col-span-3">
                    Derivation change in progress: {remoteJobHits} hits. This
                    page will refresh automatically when it finishes.
                  </p>
                ) : activeJob === "derivation-change" &&
                  isImportStatusPending ? (
                  <p className="text-xs text-muted-foreground lg:col-span-3">
                    Waiting for Dojo to report XPUB derivation change progress.
                  </p>
                ) : null}
                {!isRescanDialogOpen && rescanErrors?.form && (
                  <p className="text-xs text-destructive lg:col-span-3">
                    {rescanErrors.form}
                  </p>
                )}
                {derivationChangeErrors?.form && (
                  <p className="text-xs text-destructive lg:col-span-3">
                    {derivationChangeErrors.form}
                  </p>
                )}
                {deleteErrors?.form && (
                  <p className="text-xs text-destructive lg:col-span-3">
                    {deleteErrors.form}
                  </p>
                )}
              </div>

              <WalletActivityPanels txs={walletTxs} utxos={utxos} />

              <AlertDialog
                open={isDerivationDialogOpen}
                onOpenChange={setIsDerivationDialogOpen}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Change XPUB derivation?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Choose the derivation path to restore and rescan this XPUB
                      with force enabled.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="space-y-2">
                    <Label htmlFor="derivation-select">Derivation path</Label>
                    <Select
                      value={selectedDerivation}
                      onValueChange={handleDerivationChange}
                    >
                      <SelectTrigger
                        id="derivation-select"
                        className="w-full"
                        aria-label="Derivation path"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DERIVATION_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isChangingDerivation}>
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleConfirmDerivationChange}
                      disabled={isChangingDerivation}
                    >
                      {isChangingDerivation ? (
                        <>
                          <Spinner />
                          Applying...
                        </>
                      ) : (
                        "Confirm"
                      )}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog
                open={isDeleteDialogOpen}
                onOpenChange={setIsDeleteDialogOpen}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Delete XPUB before rescan?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes the tracked XPUB from Dojo so you can import
                      it again and run a fresh rescan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeleting}>
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleConfirmDelete}
                      disabled={isDeleting}
                      variant="destructive"
                    >
                      {isDeleting ? (
                        <>
                          <Spinner />
                          Deleting...
                        </>
                      ) : (
                        "Delete XPUB"
                      )}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </CardContent>
      )}
    </div>
  );
}

function isDerivationOption(
  value: string | null | undefined,
): value is DerivationOption {
  return value === "BIP44" || value === "BIP49" || value === "BIP84";
}

function getDerivationOption(derivation: string | null | undefined) {
  const normalized = derivation?.toLowerCase() ?? "";

  if (normalized.includes("bip84") || normalized.includes("84'")) {
    return "BIP84" as const;
  }

  if (normalized.includes("bip49") || normalized.includes("49'")) {
    return "BIP49" as const;
  }

  return "BIP44" as const;
}

function createXpubFormData(xpub: string) {
  const formData = new FormData();
  formData.set("xpub", xpub);
  return formData;
}

function InfoItem({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string | null;
  className?: string;
}) {
  return (
    <div className="space-y-1">
      <span className="text-xs text-muted-foreground uppercase font-medium">
        {label}
      </span>
      <div className={`text-sm ${className}`}>{value}</div>
    </div>
  );
}
