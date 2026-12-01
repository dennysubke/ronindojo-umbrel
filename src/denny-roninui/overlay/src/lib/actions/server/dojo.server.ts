import type { BoltzmannResultJson } from "@dojo-tools/boltzmann";
import { Effect, type ManagedRuntime, Schema } from "effect";
import {
  type ActionState,
  actionError,
  actionSuccess,
  type FormErrors,
} from "@/lib/actions/action-result";
import { BitcoinRpcClient } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import { BoltzmannService } from "@/lib/effect/boltzmann/boltzmann-pool.server";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import type { DojoTxInfoSchema } from "@/lib/effect/dojo-api/dojo-api-schema";
import { DojoApi, DojoApiError } from "@/lib/effect/dojo-api/dojo-api.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { ValidationError } from "@/lib/effect/form-validator.server";
import {
  PublicPushTxApi,
  PublicPushTxError,
} from "@/lib/effect/public-push-tx-api.server";
import type {
  PushTxSchema,
  TxInfoSchema,
  BlocksRescanSchema,
  AddressInfoSchema,
  XpubInfoSchema,
  XpubRescanSchema,
  XpubImportSchema,
  XpubDerivationChangeSchema,
  ApiKeyCreateSchema,
  ApiKeyUpdateSchema,
  ApiKeyDeleteSchema,
  BitcoinCoreSettingsSchema,
  DojoSettingsSchema,
} from "../forms/dojo";

type RuntimeServices = ManagedRuntime.ManagedRuntime.Services<
  typeof effectRuntime
>;

const logDojoActionError = (action: string, error: unknown) =>
  Effect.logError(
    Schema.isSchemaError(error)
      ? `${action} response validation failed`
      : `${action} failed`,
  );

const runDojoAction = <A, E, R extends RuntimeServices>(
  program: Effect.Effect<A, E, R>,
  action = "Dojo action",
) =>
  effectRuntime.runPromise(
    program.pipe(
      Effect.tapError((error) => logDojoActionError(action, error)),
      Effect.catch((error) => {
        if (error instanceof ValidationError) {
          return Effect.succeed(actionError(error.errors));
        }
        if (
          error instanceof DojoApiError ||
          error instanceof PublicPushTxError
        ) {
          return Effect.succeed(actionError({ form: error.message }));
        }
        return Effect.succeed(
          actionError({ form: "An unexpected error occurred" }),
        );
      }),
    ),
  );

type ApiKeyErrors = FormErrors<
  "apikey" | "label" | "expiresAt" | "active" | "form"
>;
type XpubImportSegwit = "bip49" | "bip84" | null;

const validateApiKeyExpiration = (expiresAt: string) =>
  Number.isNaN(Date.parse(expiresAt))
    ? Effect.fail(
        new ValidationError<ApiKeyErrors>({
          errors: { expiresAt: "Enter a valid expiration date." },
        }),
      )
    : Effect.succeed(new Date(expiresAt).toISOString());

const deriveXpubImportSegwit = (derivation: string): XpubImportSegwit => {
  const normalizedDerivation = derivation.toLowerCase();

  if (
    normalizedDerivation.includes("bip84") ||
    normalizedDerivation.includes("84'")
  ) {
    return "bip84";
  }

  if (
    normalizedDerivation.includes("bip49") ||
    normalizedDerivation.includes("49'")
  ) {
    return "bip49";
  }

  return null;
};

const deriveXpubImportSegwitFromEncoding = (
  xpub: string,
): XpubImportSegwit | undefined => {
  const normalizedXpub = xpub.toLowerCase();

  if (normalizedXpub.startsWith("zpub")) {
    return "bip84";
  }

  if (normalizedXpub.startsWith("ypub")) {
    return "bip49";
  }

  if (normalizedXpub.startsWith("xpub")) {
    return null;
  }

  return undefined;
};

type DojoSettingsErrors = FormErrors<"pushSoroban" | "processSoroban" | "form">;

type BitcoinCoreSettingsErrors = FormErrors<
  | "dbCache"
  | "maxMempool"
  | "mempoolExpiry"
  | "minRelayTxFee"
  | "persistMempool"
  | "banKnots"
  | "ephemeralOnion"
  | "bloomFilters"
  | "form"
>;

type DojoDashboardErrors = FormErrors<"form">;
type DojoServiceCommand = "start" | "stop" | "restart";

export const manageDojoAction = (_command: DojoServiceCommand) =>
  Promise.resolve(
    actionError<DojoDashboardErrors>({
      form: "Manage the RoninDojo app and its Dojo services in umbrelOS.",
    }),
  );

export const saveDojoSettingsAction = (
  _input: typeof DojoSettingsSchema.Type,
) =>
  Promise.resolve(
    actionError<DojoSettingsErrors>({
      form: "Change these options in the RoninDojo app settings in Umbrel.",
    }),
  );

export const saveBitcoinCoreSettingsAction = (
  _input: typeof BitcoinCoreSettingsSchema.Type,
) =>
  Promise.resolve(
    actionError<BitcoinCoreSettingsErrors>({
      form: "Change these options in the Bitcoin Node app settings.",
    }),
  );

export const pushTxAction = async (input: typeof PushTxSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { tx, provider } = input;
      if (provider === "dojo") {
        const dojoApi = yield* DojoApi;
        const res = yield* dojoApi.pushTx(tx);
        return actionSuccess({ txid: res.data });
      }

      const pubSub = yield* PubSubService;
      const torHealth = yield* pubSub.getFromCache("torHealth");
      if (torHealth?.healthy === false) {
        return yield* new PublicPushTxError({
          message:
            "Tor connectivity could not be confirmed. Check the Umbrel Tor service before broadcasting through a public API.",
        });
      }

      const publicApi = yield* PublicPushTxApi;
      const txid = yield* publicApi.pushTx(provider, tx);
      return actionSuccess({ txid });
    }),
    "Push transaction",
  );
};

export const getTxInfoAction = async (input: typeof TxInfoSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { txid } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.txInfo(txid);

      return actionSuccess(res);
    }),
    "Transaction Tool",
  );
};

type TxInfoResponse = typeof DojoTxInfoSchema.Type;
type BoltzmannErrors = FormErrors<"txid" | "form">;
type BoltzmannState = ActionState<BoltzmannErrors, BoltzmannResultJson>;

const normalizeInputs = Effect.fnUntraced(function* (
  inputs: TxInfoResponse["inputs"],
) {
  const bitcoinRpc = yield* BitcoinRpcClient;
  const normalizedInputs: [string, number][] = [];

  for (const input of inputs) {
    if (input.outpoint) {
      const { address } = yield* bitcoinRpc.decodescript(
        input.outpoint.scriptpubkey,
      );

      normalizedInputs.push([
        address ?? input.outpoint.scriptpubkey,
        input.outpoint.value,
      ]);
    }
  }

  return normalizedInputs;
});

const normalizeOutputs = (outputs: TxInfoResponse["outputs"]) => {
  const normalizedOutputs: [string, number][] = [];

  for (const output of outputs) {
    normalizedOutputs.push([
      output.address ?? output.scriptpubkey,
      output.value,
    ]);
  }

  return normalizedOutputs;
};

export const getBoltzmannAction = async (
  input: typeof TxInfoSchema.Type,
): Promise<BoltzmannState> => {
  return await effectRuntime.runPromise(
    Effect.gen(function* () {
      const { txid } = input;
      const dojoApi = yield* DojoApi;
      const boltzmann = yield* BoltzmannService;

      const res = yield* dojoApi.txInfo(txid);

      const normalizedInputs = yield* normalizeInputs(res.inputs);

      const txos = {
        inputs: normalizedInputs,
        outputs: normalizeOutputs(res.outputs),
      };

      const boltzmannResult = yield* boltzmann.compute(txos);

      return actionSuccess(boltzmannResult);
    }).pipe(
      Effect.tapError((error) => logDojoActionError("Boltzmann", error)),
      Effect.catchTags({
        DojoApiError: (error) =>
          Effect.succeed(actionError({ form: error.message })),
        BoltzmannTimeoutError: () =>
          Effect.succeed(
            actionError({ form: "Boltzmann computation timed out" }),
          ),
        BoltzmannTooManyTxosError: () =>
          Effect.succeed(actionError({ form: "Too many inputs or outputs" })),
      }),
      Effect.orElseSucceed(() =>
        actionError({ form: "An unexpected error occurred" }),
      ),
    ),
  );
};

export const blocksRescanAction = async (
  input: typeof BlocksRescanSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { fromHeight, toHeight } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.blocksRescan(fromHeight, toHeight);

      return actionSuccess(res);
    }),
  );
};

export const getAddressInfoAction = async (
  input: typeof AddressInfoSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { address } = input;
      const dojoApi = yield* DojoApi;

      const addressInfo = yield* dojoApi.addressInfo(address);
      let walletInfo = null;

      if (addressInfo.tracked) {
        walletInfo = yield* dojoApi.walletInfo(address);
      }

      return actionSuccess({ addressInfo, walletInfo });
    }),
    "Address Tool",
  );
};

export const addressImportAction = async (
  input: typeof AddressInfoSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const dojoApi = yield* DojoApi;

      const { address } = input;

      yield* dojoApi.walletInfo(address);

      return actionSuccess();
    }),
  );
};

export const addressRescanAction = async (
  input: typeof AddressInfoSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { address } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.addressRescan(address);

      return actionSuccess(res);
    }),
  );
};

export const getXpubInfoAction = async (input: typeof XpubInfoSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub } = input;
      const dojoApi = yield* DojoApi;

      const xpubInfo = yield* dojoApi.xpubInfo(xpub);
      let walletInfo = null;

      if (xpubInfo.tracked) {
        walletInfo = yield* dojoApi.walletInfo(xpub);
      }

      return actionSuccess({ xpubInfo, walletInfo, requestedXpub: xpub });
    }),
  );
};

export const xpubImportAction = async (input: typeof XpubImportSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub } = input;
      const segwit = deriveXpubImportSegwitFromEncoding(xpub);

      if (segwit === undefined) {
        return actionError({
          form: "XPUB must start with xpub, ypub, or zpub.",
        });
      }

      const dojoApi = yield* DojoApi;
      const res = yield* dojoApi.xpubImport({
        xpub,
        type: "restore",
        segwit,
        force: false,
      });

      return actionSuccess(res);
    }),
  );
};

export const xpubImportStatusAction = async (
  input: typeof XpubInfoSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.xpubImportStatus(xpub);

      return actionSuccess(res);
    }),
  );
};

export const xpubRescanAction = async (input: typeof XpubRescanSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub, startidx, gap } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.xpubRescan(xpub, startidx, gap);

      return actionSuccess(res);
    }),
  );
};

export const xpubDeleteAction = async (input: typeof XpubInfoSchema.Type) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.xpubDelete(xpub);

      return actionSuccess(res);
    }),
  );
};

export const xpubChangeDerivationAction = async (
  input: typeof XpubDerivationChangeSchema.Type,
) => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { xpub, derivation } = input;
      const dojoApi = yield* DojoApi;

      const res = yield* dojoApi.xpubImport({
        xpub,
        type: "restore",
        segwit: deriveXpubImportSegwit(derivation),
        force: true,
      });

      return actionSuccess(res);
    }),
  );
};

export const createApiKeyAction = async (
  input: typeof ApiKeyCreateSchema.Type,
): Promise<ActionState<ApiKeyErrors>> => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { label, expiresAt } = input;
      const normalizedExpiration = yield* validateApiKeyExpiration(expiresAt);
      const dojoApi = yield* DojoApi;

      yield* dojoApi.createApiKey({
        label,
        expiresAt: normalizedExpiration,
      });
      return actionSuccess();
    }),
  );
};

export const updateApiKeyAction = async (
  input: typeof ApiKeyUpdateSchema.Type,
): Promise<ActionState<ApiKeyErrors>> => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { apikey, label, expiresAt, active } = input;
      const normalizedExpiration = yield* validateApiKeyExpiration(expiresAt);
      const dojoApi = yield* DojoApi;

      yield* dojoApi.updateApiKey(apikey, {
        label,
        expiresAt: normalizedExpiration,
        active,
      });
      return actionSuccess();
    }),
  );
};

export const deleteApiKeyAction = async (
  input: typeof ApiKeyDeleteSchema.Type,
): Promise<ActionState<ApiKeyErrors>> => {
  return await runDojoAction(
    Effect.gen(function* () {
      const { apikey } = input;
      const dojoApi = yield* DojoApi;

      yield* dojoApi.deleteApiKey(apikey);
      return actionSuccess();
    }),
  );
};
