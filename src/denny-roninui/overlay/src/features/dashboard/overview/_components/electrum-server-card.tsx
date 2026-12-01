import { Copy, FileText, QrCode, RadioTower, Settings2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import * as React from "react";
import { toast } from "sonner";
import Link from "@/components/router-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { copyText } from "@/lib/copy-text";
import type { Events } from "@/lib/effect/data-emitter.server";
import { useEventData } from "@/lib/sse-store";
import { openUmbrelSystem } from "@/lib/umbrel-system-links";
import { SurfaceCard, SurfaceHeader } from "../../_components/surface-card";

type ElectrumServerType = "Fulcrum" | "Electrs" | "--";

const unavailableAddress = "Unavailable";

type Props = {
  blockchainInfoData: Events["blockchainInfo"] | null;
  dojoStatusData: Events["dojoStatus"] | null;
  initialServerType: ElectrumServerType;
  localAddress: string;
  logHref: string;
  torAddress: string;
  electrsVersion: string;
  fulcrumVersion: string;
};

export function ElectrumServerCard({
  blockchainInfoData,
  dojoStatusData,
  initialServerType,
  localAddress,
  logHref,
  torAddress,
  electrsVersion,
  fulcrumVersion,
}: Props) {
  const [displayLocalValues, setDisplayLocalValues] = React.useState(
    torAddress === unavailableAddress && localAddress !== unavailableAddress,
  );
  const serverType = initialServerType;
  const blockchainInfo = useEventData("blockchainInfo", blockchainInfoData);
  const dojoStatus = useEventData("dojoStatus", dojoStatusData);
  const serverVersion =
    serverType === "Electrs"
      ? electrsVersion
      : serverType === "Fulcrum"
        ? fulcrumVersion
        : null;

  const tcpAddress = displayLocalValues ? localAddress : torAddress;
  const hasTcpAddress = tcpAddress !== unavailableAddress;
  const qrCodeValue = hasTcpAddress ? `tcp://${tcpAddress}` : "";
  const bitcoinCoreHeight = blockchainInfo?.headers ?? 0;
  const indexerHeight = dojoStatus?.indexer.maxHeight ?? 0;
  const syncPercentage =
    bitcoinCoreHeight > 0
      ? Math.min(100, (indexerHeight / bitcoinCoreHeight) * 100)
      : 0;
  const isSynced =
    bitcoinCoreHeight > 0 && indexerHeight >= bitcoinCoreHeight - 3;
  const syncBadgeClasses = isSynced
    ? "text-emerald-500 border-emerald-500/40"
    : "text-amber-500 border-amber-500/40";

  const openIndexer = React.useCallback(
    () =>
      openUmbrelSystem({
        appStore: serverType === "Fulcrum" ? "fulcrum" : "electrs",
      }),
    [serverType],
  );
  const handleCopy = React.useCallback(async () => {
    if (!hasTcpAddress) {
      return;
    }

    try {
      await copyText(tcpAddress);
      toast.success("Electrum server address copied to clipboard");
    } catch {
      const field = document.getElementById("tcp-address");
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      }
      toast.info("Select and copy the address from the field.");
    }
  }, [hasTcpAddress, tcpAddress]);

  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Electrum server"
        icon={<RadioTower className="size-4" />}
      />
      <CardContent className="flex h-full flex-col gap-4">
        <div className="border-t border-sidebar-border/60 pt-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Active service
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="font-heading text-2xl text-foreground">
              {serverType}
            </p>
            {serverVersion && serverVersion !== "—" ? (
              <Badge variant="outline">Version {serverVersion}</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect a wallet to your Electrum server.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Dialog>
            <DialogTrigger
              render={
                <Button variant="outline" size="sm" className="w-full">
                  <QrCode className="mr-2 h-4 w-4" />
                  Pairing info
                </Button>
              }
            />
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Electrum pairing info</DialogTitle>
                <DialogDescription>
                  Use the following address to connect your Electrum wallet.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col items-center space-y-6 py-4">
                <div className="w-full rounded-2xl border border-sidebar-border bg-muted/20 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <Label
                        htmlFor="display-local-values"
                        className="text-sm font-bold"
                      >
                        Display local values
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Toggle between local network and Tor address values.
                      </p>
                    </div>
                    <Switch
                      id="display-local-values"
                      checked={displayLocalValues}
                      onCheckedChange={setDisplayLocalValues}
                    />
                  </div>
                </div>

                {hasTcpAddress ? (
                  <div className="bg-white p-4 rounded-xl">
                    <QRCodeSVG value={qrCodeValue} size={200} level="H" />
                  </div>
                ) : (
                  <div className="flex w-full items-center justify-center rounded-xl border border-dashed border-sidebar-border bg-muted/20 px-4 py-8 text-sm text-muted-foreground">
                    Address is currently unavailable.
                  </div>
                )}
                <div className="flex w-full items-center space-x-2">
                  <div className="grid flex-1 gap-2">
                    <Input
                      id="tcp-address"
                      value={tcpAddress}
                      readOnly
                      className="bg-muted/50"
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    className="px-3"
                    onClick={handleCopy}
                    disabled={!hasTcpAddress}
                  >
                    <span className="sr-only">Copy</span>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button variant="outline" size="sm" onClick={openIndexer}>
            <Settings2 className="mr-2 size-4" /> View in Umbrel
          </Button>
        </div>

        <div className="space-y-2 border-t border-sidebar-border/60 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Sync status
            </span>
            <Badge variant="outline" className={syncBadgeClasses}>
              {!blockchainInfo || !dojoStatus
                ? "Unavailable"
                : isSynced
                  ? "Synced"
                  : "Syncing"}
            </Badge>
          </div>
          <Progress
            value={blockchainInfo && dojoStatus ? syncPercentage : null}
          >
            <ProgressLabel className="text-xs text-muted-foreground">
              Index
            </ProgressLabel>
            <ProgressValue />
          </Progress>
        </div>

        <Link
          href={logHref}
          className="mt-auto inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <FileText className="size-4" />
          Service logs
        </Link>
      </CardContent>
    </SurfaceCard>
  );
}
