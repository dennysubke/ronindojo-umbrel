import { Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { TorIcon } from "@/components/icons/tor";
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
  torAddress: string | null;
  label?: string;
  showLabel?: boolean;
  variant?: "default" | "outline" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg" | "icon" | "icon-sm";
  className?: string;
};

export function TorAddressButton({
  torAddress,
  label = "Onion address",
  showLabel = true,
  variant = "outline",
  size = "sm",
  className,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const address = torAddress ?? "";
  const hasTorAddress = address.length > 0;

  const qrValue = useMemo(
    () => (hasTorAddress ? address : ""),
    [address, hasTorAddress],
  );

  const handleCopy = useCallback(async () => {
    if (!hasTorAddress) {
      return;
    }

    try {
      await copyText(address);
      toast.success("RoninUI Tor address copied to clipboard");
    } catch (error) {
      console.error("Failed to copy RoninUI Tor address:", error);
      toast.error("Failed to copy RoninUI Tor address.");
    }
  }, [address, hasTorAddress]);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          <Button
            variant={variant}
            size={size}
            className={className}
            aria-label="Open Tor onion address"
          >
            <TorIcon className="size-4" />
            {showLabel ? label : null}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>RoninUI Tor address</DialogTitle>
          <DialogDescription>
            Open this address in Tor Browser to use the RoninUI dashboard.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-6 py-2">
          {hasTorAddress ? (
            <>
              <div className="rounded-xl bg-white p-4">
                <QRCodeSVG value={qrValue} size={180} level="H" />
              </div>
              <div className="flex w-full items-center gap-2">
                <Input
                  value={address}
                  readOnly
                  className="bg-muted/50"
                  aria-label="RoninUI Tor address"
                />
                <Button
                  type="button"
                  size="icon"
                  onClick={handleCopy}
                  disabled={!hasTorAddress}
                >
                  <span className="sr-only">Copy Tor address</span>
                  <Copy className="size-4" />
                </Button>
              </div>
            </>
          ) : (
            <div className="w-full rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              The dashboard onion address is unavailable. Check remote access in
              Umbrel Settings.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
