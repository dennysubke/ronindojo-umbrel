import { Copy, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

type Props = {
  onionAddress: string | null;
};

export function BitcoinCorePairingDialog({ onionAddress }: Props) {
  const addressValue = onionAddress ?? "";
  const hasAddress = addressValue.length > 0;

  const handleCopy = useCallback(async () => {
    if (!hasAddress) {
      return;
    }

    try {
      await copyText(addressValue);
      toast.success("Bitcoin Core onion address copied to clipboard");
    } catch {
      toast.error("Failed to copy the Bitcoin Core onion address");
    }
  }, [addressValue, hasAddress]);

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="outline">
            <QrCode data-icon="inline-start" />
            Pairing info
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bitcoin Core pairing info</DialogTitle>
          <DialogDescription>
            Use this address to connect Bisq to Bitcoin Core.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-6 py-4">
          {hasAddress ? (
            <div className="rounded-xl bg-white p-4">
              <QRCodeSVG value={addressValue} size={200} level="H" />
            </div>
          ) : (
            <div className="flex w-full items-center justify-center rounded-xl border border-dashed border-sidebar-border bg-muted/20 px-4 py-8 text-sm text-muted-foreground">
              Address is currently unavailable.
            </div>
          )}

          <div className="flex w-full items-center gap-2">
            <Input
              id="bitcoin-core-onion-address"
              value={addressValue}
              readOnly
              placeholder="Unavailable"
              autoComplete="off"
              spellCheck={false}
              className="bg-muted/50 font-mono"
            />
            <Button
              type="button"
              size="icon"
              onClick={handleCopy}
              disabled={!hasAddress}
              aria-label="Copy Bitcoin Core onion address"
            >
              <Copy />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
