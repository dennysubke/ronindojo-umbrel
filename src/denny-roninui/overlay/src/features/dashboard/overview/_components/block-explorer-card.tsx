import { Compass, Copy, ExternalLink, FileText, QrCode } from "lucide-react";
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
import { copyText } from "@/lib/copy-text";
import { openUmbrelSystem } from "@/lib/umbrel-system-links";
import { SurfaceCard, SurfaceHeader } from "../../_components/surface-card";

export type BlockExplorerType = "Mempool Space" | "BTC-RPC Explorer" | "--";

const unavailableUrl = "Unavailable";
const showMempool = () => openUmbrelSystem({ appStore: "mempool" });

type BlockExplorerCardProps = {
  explorerType: BlockExplorerType;
  logHref: string;
  onionUrl: string;
  btcRpcExplorerVersion: string;
  mempoolSpaceVersion: string;
};

export function BlockExplorerCard({
  explorerType,
  logHref,
  onionUrl,
  btcRpcExplorerVersion,
  mempoolSpaceVersion,
}: BlockExplorerCardProps) {
  const currentExplorerType = explorerType;
  const explorerVersion =
    currentExplorerType === "BTC-RPC Explorer"
      ? btcRpcExplorerVersion
      : currentExplorerType === "Mempool Space"
        ? mempoolSpaceVersion
        : null;
  const hasExplorerUrl = onionUrl !== unavailableUrl;
  const qrCodeValue = hasExplorerUrl ? onionUrl : "";

  const openExplorer = React.useCallback(
    () => window.open(onionUrl, "_blank", "noopener,noreferrer"),
    [onionUrl],
  );
  const handleCopy = React.useCallback(async () => {
    if (!hasExplorerUrl) {
      return;
    }

    try {
      await copyText(onionUrl);
      toast.success("Block explorer URL copied to clipboard");
    } catch {
      const field = document.getElementById("explorer-url");
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      }
      toast.info("Select and copy the address from the field.");
    }
  }, [hasExplorerUrl, onionUrl]);

  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Block explorer"
        icon={<Compass className="size-4" />}
      />
      <CardContent className="flex h-full flex-col gap-4">
        <div className="border-t border-sidebar-border/60 pt-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Active service
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="font-heading text-2xl text-foreground">
              {currentExplorerType}
            </p>
            {explorerVersion && explorerVersion !== "—" ? (
              <Badge variant="outline">Version {explorerVersion}</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Explore blocks and transactions with Mempool on your Umbrel.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={showMempool}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            View in Umbrel
          </Button>

          <Dialog>
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={!hasExplorerUrl}
                >
                  <QrCode className="mr-2 h-4 w-4" />
                  Pairing info
                </Button>
              }
            />
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Block explorer pairing info</DialogTitle>
                <DialogDescription>
                  Use the following URL to connect to your block explorer.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col items-center gap-6 py-4">
                {hasExplorerUrl ? (
                  <div className="rounded-xl bg-white p-4">
                    <QRCodeSVG value={qrCodeValue} size={200} level="H" />
                  </div>
                ) : (
                  <div className="flex w-full items-center justify-center rounded-xl border border-dashed border-sidebar-border bg-muted/20 px-4 py-8 text-sm text-muted-foreground">
                    URL is currently unavailable.
                  </div>
                )}
                <div className="flex w-full items-center gap-2">
                  <div className="grid flex-1 gap-2">
                    <Input
                      id="explorer-url"
                      value={onionUrl}
                      readOnly
                      className="bg-muted/50"
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    className="px-3"
                    onClick={handleCopy}
                    disabled={!hasExplorerUrl}
                  >
                    <span className="sr-only">Copy</span>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {hasExplorerUrl && (
            <Button variant="outline" size="sm" onClick={openExplorer}>
              <ExternalLink className="mr-2 size-4" /> Open over Tor
            </Button>
          )}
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
