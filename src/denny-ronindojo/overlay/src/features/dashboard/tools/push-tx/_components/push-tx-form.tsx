import { type SubmitEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  type ActionState,
  type FormErrors,
  isActionError,
  isActionSuccess,
} from "@/lib/actions/action-result";
import { pushTxAction } from "@/lib/actions/dojo";
import type { TorHealth } from "@/lib/data/tor-health.server";
import { useServerAction } from "@/lib/use-server-action";

const providers = [
  {
    value: "dojo",
    label: "Local Dojo",
    description: "Broadcast through your own Dojo node.",
  },
  {
    value: "mempool",
    label: "mempool.space",
    description: "Broadcast through mempool.space over Tor.",
  },
  {
    value: "blockstream",
    label: "blockstream.info",
    description: "Broadcast through blockstream.info over Tor.",
  },
];

export function PushTxForm({
  publicBroadcastsEnabled,
  dojoAvailable = true,
  torHealth = null,
}: {
  publicBroadcastsEnabled: boolean;
  dojoAvailable?: boolean;
  torHealth?: TorHealth | null;
}) {
  type PushTxErrors = FormErrors<"tx" | "provider" | "form">;
  type PushTxData = { txid: string };
  const initialState: ActionState<PushTxErrors, PushTxData> = null;
  const pushAction = pushTxAction as (
    formData: FormData,
  ) => Promise<ActionState<PushTxErrors, PushTxData>>;
  const [state, action, isPending] = useServerAction(pushAction, initialState);
  const [selectedProvider, setProvider] = useState("dojo");
  const provider = publicBroadcastsEnabled ? selectedProvider : "dojo";
  const allowedProviders = publicBroadcastsEnabled
    ? providers
    : providers.filter((option) => option.value === "dojo");
  const dojoUnavailable = provider === "dojo" && !dojoAvailable;
  const torUnavailable = torHealth?.healthy === false;
  const providerUnavailable =
    dojoUnavailable || (provider !== "dojo" && torUnavailable);

  const errors = isActionError(state) ? state.errors : undefined;
  const success = isActionSuccess(state);
  const txid = success ? state.data?.txid : undefined;

  useEffect(() => {
    if (!isPending && success) {
      toast.success("Transaction pushed successfully");
    }
  }, [success, isPending]);

  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      action(new FormData(event.currentTarget));
    },
    [action],
  );

  return (
    <form method="post" onSubmit={handleSubmit}>
      <CardContent>
        <FieldGroup className="max-w-4xl">
          <FieldSet disabled={isPending}>
            <FieldLegend id="push-tx-provider-label" variant="label">
              Broadcast through
            </FieldLegend>
            <RadioGroup
              name="provider"
              value={provider}
              onValueChange={setProvider}
              disabled={isPending}
              aria-labelledby="push-tx-provider-label"
              aria-describedby={
                errors?.provider ? "push-tx-provider-error" : undefined
              }
              className={publicBroadcastsEnabled ? "sm:grid-cols-3" : undefined}
            >
              {allowedProviders.map((option) => {
                const unavailable =
                  option.value === "dojo" ? !dojoAvailable : torUnavailable;
                const description = unavailable
                  ? option.value === "dojo"
                    ? "Your Dojo is unavailable. Start it and wait for it to sync."
                    : "Tor connectivity could not be confirmed. Check the Umbrel Tor service."
                  : option.description;

                return (
                  <FieldLabel
                    key={option.value}
                    htmlFor={`push-tx-${option.value}`}
                  >
                    <Field
                      orientation="horizontal"
                      data-invalid={!!errors?.provider}
                      data-disabled={isPending || unavailable}
                    >
                      <FieldContent>
                        <FieldTitle>{option.label}</FieldTitle>
                        <FieldDescription>{description}</FieldDescription>
                      </FieldContent>
                      <RadioGroupItem
                        id={`push-tx-${option.value}`}
                        value={option.value}
                        disabled={unavailable}
                        aria-invalid={!!errors?.provider}
                      />
                    </Field>
                  </FieldLabel>
                );
              })}
            </RadioGroup>
            {publicBroadcastsEnabled && torHealth?.healthy == null && (
              <FieldDescription>
                {torHealth?.reason === "CONNECTIVITY_UNAVAILABLE"
                  ? "Tor health could not be checked because connectivity is unavailable. Public broadcasts will still be attempted through Tor."
                  : "Tor health has not been confirmed yet. Public broadcasts will still be attempted through Tor."}
              </FieldDescription>
            )}
            <FieldError id="push-tx-provider-error">
              {errors?.provider}
            </FieldError>
          </FieldSet>
          <Field data-invalid={!!errors?.tx} data-disabled={isPending}>
            <FieldLabel htmlFor="tx">Raw Transaction (Hex)</FieldLabel>
            <FieldContent>
              <Textarea
                id="tx"
                name="tx"
                className="min-h-[200px] font-mono"
                required
                disabled={isPending}
                aria-invalid={!!errors?.tx}
                aria-describedby={errors?.tx ? "push-tx-error" : undefined}
              />
              <FieldError id="push-tx-error">{errors?.tx}</FieldError>
              <FieldError>{errors?.form}</FieldError>
              {success && txid && (
                <p role="status" className="break-all text-sm">
                  Transaction ID: {txid}
                </p>
              )}
            </FieldContent>
          </Field>
        </FieldGroup>
      </CardContent>
      <CardFooter className="flex justify-end border-t pt-6 mt-4">
        <Button type="submit" disabled={isPending || providerUnavailable}>
          {isPending ? (
            <>
              <Spinner />
              Pushing...
            </>
          ) : (
            "Push Transaction"
          )}
        </Button>
      </CardFooter>
    </form>
  );
}
