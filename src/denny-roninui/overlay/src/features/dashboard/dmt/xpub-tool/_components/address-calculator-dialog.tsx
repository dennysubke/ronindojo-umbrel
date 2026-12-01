import { CalculatorIcon, CopyIcon } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { type ChangeEvent, useCallback, useMemo, useState } from "react";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type AddressChain,
  deriveXpubAddress,
  MAX_NON_HARDENED_INDEX,
} from "@/lib/bitcoin/xpub-address";
import { copyText } from "@/lib/copy-text";

type Props = {
  xpub: string;
  derivation: string | null;
  defaultExternalIndex: number;
  defaultInternalIndex: number;
};

type DerivationResult =
  | {
      value: ReturnType<typeof deriveXpubAddress>;
      error: null;
    }
  | {
      value: null;
      error: string;
    };

export function AddressCalculatorDialog({
  xpub,
  derivation,
  defaultExternalIndex,
  defaultInternalIndex,
}: Props) {
  const [chain, setChain] = useState<AddressChain>(0);
  const [externalIndex, setExternalIndex] = useState(
    defaultExternalIndex.toString(),
  );
  const [internalIndex, setInternalIndex] = useState(
    defaultInternalIndex.toString(),
  );
  const chainValues = useMemo(() => (chain === 0 ? ["0"] : ["1"]), [chain]);
  const indexValue = chain === 0 ? externalIndex : internalIndex;

  const result = useMemo<DerivationResult>(() => {
    if (!/^\d+$/.test(indexValue)) {
      return { value: null, error: "Enter a whole address index." };
    }

    try {
      return {
        value: deriveXpubAddress({
          xpub,
          chain,
          index: Number(indexValue),
          derivation,
        }),
        error: null,
      };
    } catch (error) {
      return {
        value: null,
        error:
          error instanceof Error
            ? error.message
            : "Unable to derive an address from this XPUB.",
      };
    }
  }, [chain, derivation, indexValue, xpub]);

  const handleChainChange = useCallback((values: string[]) => {
    const nextChain = values[0];

    if (nextChain === "0") {
      setChain(0);
    } else if (nextChain === "1") {
      setChain(1);
    }
  }, []);

  const handleIndexChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (chain === 0) {
        setExternalIndex(event.target.value);
      } else {
        setInternalIndex(event.target.value);
      }
    },
    [chain],
  );

  const handleCopy = useCallback(async () => {
    if (!result.value) {
      return;
    }

    try {
      await copyText(result.value.address);
      toast.success("Address copied to clipboard");
    } catch (error) {
      console.error("Failed to copy derived address:", error);
      toast.error("Failed to copy address.");
    }
  }, [result.value]);

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button type="button" variant="secondary" className="w-1/2">
            <CalculatorIcon data-icon="inline-start" />
            Address calculator
          </Button>
        }
      />
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Address calculator</DialogTitle>
          <DialogDescription>
            Derive receive or change addresses locally from this tracked XPUB.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-start">
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel>Address type</FieldLabel>
              <ToggleGroup
                value={chainValues}
                onValueChange={handleChainChange}
                variant="outline"
                spacing={0}
                className="w-full"
                aria-label="Address type"
              >
                <ToggleGroupItem value="0" className="flex-1">
                  Receive
                </ToggleGroupItem>
                <ToggleGroupItem value="1" className="flex-1">
                  Change
                </ToggleGroupItem>
              </ToggleGroup>
              <FieldDescription>
                Receive uses chain 0; change uses chain 1.
              </FieldDescription>
            </Field>

            <Field data-invalid={!!result.error}>
              <FieldLabel htmlFor="xpub-address-index">
                Address index
              </FieldLabel>
              <Input
                id="xpub-address-index"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_NON_HARDENED_INDEX}
                step={1}
                value={indexValue}
                onChange={handleIndexChange}
                aria-invalid={!!result.error}
              />
              <FieldDescription>
                Defaults to Dojo&apos;s next unused index for this chain.
              </FieldDescription>
              {result.error ? <FieldError>{result.error}</FieldError> : null}
            </Field>
          </FieldGroup>

          <div className="flex min-w-0 flex-col items-center gap-4">
            {result.value ? (
              <>
                <div className="rounded-3xl bg-white p-4">
                  <QRCodeSVG
                    value={result.value.address}
                    size={200}
                    level="H"
                    title={`Bitcoin address ${result.value.address}`}
                  />
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  {result.value.derivation} · {result.value.path}
                </p>
                <InputGroup>
                  <InputGroupInput
                    value={result.value.address}
                    readOnly
                    className="font-mono text-xs"
                    aria-label="Derived Bitcoin address"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-sm"
                      onClick={handleCopy}
                      aria-label="Copy derived Bitcoin address"
                    >
                      <CopyIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </>
            ) : (
              <div className="flex min-h-64 w-full items-center justify-center rounded-3xl border border-dashed px-6 text-center text-sm text-muted-foreground">
                Enter a valid index to calculate an address.
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
