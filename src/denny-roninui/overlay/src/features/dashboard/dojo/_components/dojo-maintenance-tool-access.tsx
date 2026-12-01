import { Copy, ExternalLink, Wrench } from "lucide-react";
import * as React from "react";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { copyText } from "@/lib/copy-text";

type Props = {
  dojoMaintenanceToolUrl: string | null;
};

export function DojoMaintenanceToolAccess({ dojoMaintenanceToolUrl }: Props) {
  const onionAddressValue = dojoMaintenanceToolUrl ?? "";
  const hasMaintenanceToolUrl = onionAddressValue.length > 0;
  const handleOpenMaintenanceTool = React.useCallback(() => {
    if (!hasMaintenanceToolUrl) {
      return;
    }

    window.open(onionAddressValue, "_blank", "noopener,noreferrer");
  }, [hasMaintenanceToolUrl, onionAddressValue]);

  const handleCopyOnionAddress = React.useCallback(async () => {
    if (!hasMaintenanceToolUrl) {
      return;
    }

    try {
      await copyText(onionAddressValue);
      toast.success("Dojo Maintenance Tool onion address copied to clipboard");
    } catch {
      toast.error("Copy was blocked. Select the value and copy it manually.");
    }
  }, [hasMaintenanceToolUrl, onionAddressValue]);

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" className="w-full">
            <Wrench data-icon="inline-start" />
            Maintenance Tool
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dojo Maintenance Tool</DialogTitle>
          <DialogDescription>
            Open Dojo Maintenance Tool in a new browser window.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-2">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="dojo-maintenance-onion-address">
                Onion address
              </FieldLabel>
              <InputGroup data-disabled={!hasMaintenanceToolUrl}>
                <InputGroupInput
                  id="dojo-maintenance-onion-address"
                  value={onionAddressValue}
                  readOnly
                  disabled={!hasMaintenanceToolUrl}
                  placeholder="Unavailable"
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                />
                <InputGroupAddon align="inline-end">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <InputGroupButton
                          size="icon-xs"
                          aria-label="Copy onion address"
                          disabled={!hasMaintenanceToolUrl}
                          onClick={handleCopyOnionAddress}
                        >
                          <Copy />
                        </InputGroupButton>
                      }
                    />
                    <TooltipContent>Copy onion address</TooltipContent>
                  </Tooltip>
                </InputGroupAddon>
              </InputGroup>
            </Field>

            <p className="text-sm text-muted-foreground">
              The administrator key is available in your Dojo app under
              Advanced.
            </p>
          </FieldGroup>

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              className="w-full"
              disabled={!hasMaintenanceToolUrl}
              onClick={handleOpenMaintenanceTool}
            >
              <ExternalLink data-icon="inline-start" />
              Open Dojo Maintenance Tool
            </Button>
            {!hasMaintenanceToolUrl ? (
              <p className="text-sm leading-6 text-muted-foreground">
                Dojo Maintenance Tool URL is currently unavailable.
              </p>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
