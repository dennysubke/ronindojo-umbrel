import { Copy, FileText, Gauge, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import * as React from "react";
import { toast } from "sonner";
import Link from "@/components/router-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { DojoMaintenanceToolAccess } from "@/features/dashboard/dojo/_components/dojo-maintenance-tool-access";
import { copyText } from "@/lib/copy-text";
import type { Events } from "@/lib/effect/data-emitter.server";
import type { DojoPairingPayload } from "@/lib/effect/dojo-api/dojo-api-schema";
import { useEventData } from "@/lib/sse-store";
import { cn } from "@/lib/utils";
import { SurfaceCard, SurfaceHeader } from "../../_components/surface-card";

type Props = {
  blockchainInfoData: Events["blockchainInfo"] | null;
  dockerContainersData: { Names: string[]; State: string; Status: string }[];
  dojoStatusData: Events["dojoStatus"] | null;
  dojoPairingData: DojoPairingPayload | null;
  dojoMaintenanceToolUrl: string | null;
};

export function SamouraiDojoCard(props: Props) {
  const blockchainInfo = useEventData(
    "blockchainInfo",
    props.blockchainInfoData,
  );
  const dojoStatus = useEventData("dojoStatus", props.dojoStatusData);

  const bitcoinCoreHeight = blockchainInfo?.headers;
  const dojoHeight = dojoStatus?.blocks;
  const syncPercentage =
    bitcoinCoreHeight !== undefined &&
    bitcoinCoreHeight > 0 &&
    dojoHeight !== undefined
      ? Math.min(100, (dojoHeight / bitcoinCoreHeight) * 100)
      : null;
  const isSynced =
    bitcoinCoreHeight !== undefined &&
    bitcoinCoreHeight > 0 &&
    dojoHeight !== undefined &&
    dojoHeight >= bitcoinCoreHeight - 3;
  const syncBadgeClasses = isSynced
    ? "text-emerald-500 border-emerald-500/40"
    : "text-amber-500 border-amber-500/40";
  const allContainersRunning =
    props.dockerContainersData.length > 0 &&
    props.dockerContainersData.every(
      (container) => container.State.toLowerCase() === "running",
    );
  const containerStatusLabel = allContainersRunning ? "Running" : "Issues";
  const containerStatusBadgeClasses = allContainersRunning
    ? "text-emerald-500 border-emerald-500/40"
    : "text-amber-500 border-amber-500/40";
  const pairingInfo = props.dojoPairingData;
  const pairingPayload =
    pairingInfo === null ? "" : JSON.stringify(pairingInfo, null, 2);
  const pairingQrPayload =
    pairingInfo === null ? "" : JSON.stringify(pairingInfo);
  const hasPairingPayload = pairingQrPayload.length > 0;
  const pairingTextareaValue = hasPairingPayload
    ? pairingPayload
    : "Pairing information is currently unavailable.";

  const handleCopyPairingPayload = React.useCallback(async () => {
    if (!hasPairingPayload) {
      return;
    }

    try {
      await copyText(pairingPayload);
      toast.success("Dojo pairing payload copied to clipboard");
    } catch {
      toast.error("Copy was blocked. Select the value and copy it manually.");
    }
  }, [hasPairingPayload, pairingPayload]);

  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Samourai Dojo"
        icon={<Gauge className="size-4" />}
        action={
          <Badge variant="outline" className={containerStatusBadgeClasses}>
            {containerStatusLabel}
          </Badge>
        }
      />
      <CardContent className="space-y-5">
        <div className="space-y-3 border-b border-sidebar-border/60 pb-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Sync status
              </p>
              <p className="mt-2 font-heading text-3xl text-foreground">
                {syncPercentage === null
                  ? "—"
                  : `${syncPercentage.toFixed(2)}%`}
              </p>
            </div>
            <Badge variant="outline" className={syncBadgeClasses}>
              {syncPercentage === null
                ? "Unavailable"
                : isSynced
                  ? "Synced"
                  : "Syncing"}
            </Badge>
          </div>
          {syncPercentage !== null && <Progress value={syncPercentage} />}
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.75rem),1fr))] gap-2">
          <Dialog>
            <DialogTrigger
              render={
                <Button variant="outline" size="sm" className="w-full">
                  <QrCode className="mr-2 h-4 w-4" />
                  Pairing info
                </Button>
              }
            />
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Dojo pairing info</DialogTitle>
                <DialogDescription>
                  Scan this QR code with a compatible wallet to pair it with
                  your Dojo.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col items-center space-y-6 py-4">
                {hasPairingPayload ? (
                  <div className="bg-white p-4 rounded-xl">
                    <QRCodeSVG value={pairingQrPayload} size={200} level="H" />
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-xl border border-dashed border-sidebar-border bg-muted/20 px-4 py-8 text-sm text-muted-foreground">
                    Pairing information is currently unavailable.
                  </div>
                )}

                <div className="relative w-full min-w-0 overflow-hidden">
                  <Textarea
                    id="dojo-pairing-payload"
                    value={pairingTextareaValue}
                    readOnly
                    rows={7}
                    className="min-h-28 w-full max-w-full resize-none overflow-auto bg-muted/50 font-mono text-xs leading-relaxed pr-12 [field-sizing:fixed] [overflow-wrap:anywhere]"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="absolute top-2 right-2 size-8 rounded-lg bg-background/90"
                    onClick={handleCopyPairingPayload}
                    disabled={!hasPairingPayload}
                  >
                    <span className="sr-only">Copy pairing payload</span>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Link
            href="/logs/nodejs"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "w-full",
            )}
          >
            <FileText className="mr-2 h-4 w-4" />
            Dojo logs
          </Link>

          <DojoMaintenanceToolAccess
            dojoMaintenanceToolUrl={props.dojoMaintenanceToolUrl}
          />
        </div>
      </CardContent>
    </SurfaceCard>
  );
}
