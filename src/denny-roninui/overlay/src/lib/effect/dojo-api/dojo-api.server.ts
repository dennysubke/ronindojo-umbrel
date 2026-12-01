import {
  Arbitrary,
  Config,
  Context,
  Data,
  Effect,
  Array as EffectArray,
  Layer,
  Option,
  pipe,
  Redacted,
  Ref,
  type Schema,
} from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientError,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";

import type { HexString } from "@/lib/effect/schemas";
import { ConfigService } from "../config.server.ts";

import * as DojoApiSchema from "./dojo-api-schema.ts";

export class InvalidDojoUrlError extends Data.TaggedError(
  "InvalidDojoUrlError",
)<{
  cause: unknown;
}> {
  readonly message = "Invalid Dojo URL";
}

export class DojoApiError extends Data.TaggedError("DojoApiError")<{
  message: string;
}> {}

const isStatusCodeError = (
  error: unknown,
): error is HttpClientError.HttpClientError & {
  readonly reason: HttpClientError.StatusCodeError;
} =>
  HttpClientError.isHttpClientError(error) &&
  error.reason._tag === "StatusCodeError";

export class DojoApi extends Context.Service<DojoApi>()("DojoApi", {
  make: Effect.gen(function* () {
    const host = yield* Config.String("DOJO_HOST");
    const network = yield* Config.Literals(
      ["mainnet", "testnet"],
      "DOJO_NETWORK",
    );
    const prefix = network === "mainnet" ? "/v2" : "/test/v2";
    const transport = yield* HttpClient.HttpClient;
    const defaultClient = HttpClient.transformResponse(transport, (request) =>
      Effect.provideService(request, FetchHttpClient.RequestInit, {
        redirect: "error",
      }),
    );

    const accessToken = yield* Ref.make<Option.Option<string>>(Option.none());

    // Read the bundled Tor service’s current wallet hostname after bootstrap.
    const getDojoUrl = HttpClient.filterStatusOk(defaultClient)
      .get(`http://${host}:8081/onion`)
      .pipe(
        Effect.flatMap((response) => response.text),
        Effect.map((text) => text.trim()),
        Effect.flatMap((onion) =>
          /^[a-z2-7]{56}\.onion$/.test(onion)
            ? Effect.succeed(`http://${onion}${prefix}`)
            : Effect.fail(
                new InvalidDojoUrlError({
                  cause: "Dojo has not published a valid Tor address",
                }),
              ),
        ),
        Effect.timeout("5 seconds"),
        Effect.mapError((cause) => new InvalidDojoUrlError({ cause })),
      );

    const getDojoAdminKey = Config.Redacted("DOJO_ADMIN_KEY");

    const unauthorizedClient = defaultClient.pipe(
      HttpClient.filterStatusOk,
      HttpClient.mapRequest(
        HttpClientRequest.prependUrl(`http://${host}:8080${prefix}`),
      ),
    );

    const getAccessToken = getDojoAdminKey.pipe(
      Effect.map((adminKey) =>
        HttpClientRequest.post("/auth/login").pipe(
          HttpClientRequest.bodyUrlParams({ apikey: Redacted.value(adminKey) }),
        ),
      ),
      Effect.flatMap(unauthorizedClient.execute),
      Effect.timeout("10 seconds"),
      Effect.flatMap(
        HttpClientResponse.schemaBodyJson(DojoApiSchema.DojoAuthSchema),
      ),
      Effect.map((res) => res.authorizations.access_token),
      Effect.mapError(
        () =>
          new DojoApiError({
            message: "Could not authenticate to the bundled Dojo API.",
          }),
      ),
      Effect.tap((freshToken) => Ref.set(accessToken, Option.some(freshToken))),
    );

    const authorizedClient = unauthorizedClient.pipe(
      HttpClient.mapRequestEffect((req) =>
        Ref.get(accessToken).pipe(
          Effect.flatMap(
            Option.match({
              onSome: (token) =>
                Effect.succeed(HttpClientRequest.bearerToken(token)(req)),
              onNone: () =>
                getAccessToken.pipe(
                  Effect.map((freshToken) =>
                    HttpClientRequest.bearerToken(freshToken)(req),
                  ),
                ),
            }),
          ),
        ),
      ),
    );

    const executeWithAuthRefresh =
      <S extends Schema.Constraint>(bodySchema: S) =>
      (request: HttpClientRequest.HttpClientRequest) =>
        authorizedClient.execute(request).pipe(
          Effect.catchIf(
            (error) =>
              isStatusCodeError(error) && error.reason.response.status === 401,
            () =>
              getAccessToken.pipe(
                Effect.flatMap(() => authorizedClient.execute(request)),
              ),
          ),
          Effect.flatMap(
            HttpClientResponse.schemaBodyJson(bodySchema, { errors: "all" }),
          ),
          Effect.catchIf(isStatusCodeError, (error) => {
            const response = error.reason.response;
            return pipe(
              response,
              HttpClientResponse.schemaBodyJson(DojoApiSchema.DojoErrorSchema),
              Effect.mapError(
                () =>
                  new DojoApiError({
                    message: `Request failed with status ${response.status}`,
                  }),
              ),
              Effect.flatMap((errorRes) =>
                Effect.fail(new DojoApiError({ message: errorRes.error })),
              ),
            );
          }),
        );

    const pairingPayload = HttpClientRequest.get("/support/pairing").pipe(
      executeWithAuthRefresh(DojoApiSchema.DojoPairingSchema),
      Effect.zip(getDojoUrl),
      Effect.map(([payload, dojoUrl]) => ({
        ...payload,
        pairing: {
          ...payload.pairing,
          url: dojoUrl,
        },
      })),
    );

    return {
      status: HttpClientRequest.get("/status").pipe(
        executeWithAuthRefresh(DojoApiSchema.DojoStatusSchema),
        // The API waits up to five seconds for its indexer before returning
        // a partial response with its own tracker/database height.
        Effect.timeout("8 seconds"),
      ),
      pairingPayload,
      fees: HttpClientRequest.get("/fees").pipe(
        executeWithAuthRefresh(DojoApiSchema.DojoFeesSchema),
      ),
      feeEstimates: HttpClientRequest.get("/fees/estimator").pipe(
        executeWithAuthRefresh(DojoApiSchema.DojoFeeEstimatesSchema),
      ),
      pushTx: (txHex: HexString) =>
        HttpClientRequest.post("/pushtx/").pipe(
          HttpClientRequest.bodyUrlParams({ tx: txHex }),
          executeWithAuthRefresh(DojoApiSchema.DojoPushTxSchema),
        ),
      blocksRescan: (fromHeight: number, toHeight: number) =>
        HttpClientRequest.get("/tracker/support/rescan").pipe(
          HttpClientRequest.appendUrlParams({ fromHeight, toHeight }),
          executeWithAuthRefresh(DojoApiSchema.DojoBlocksRescanSchema),
        ),
      txInfo: (txid: string) =>
        HttpClientRequest.get(`/tx/${txid}?fees=1`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoTxInfoSchema),
        ),
      addressInfo: (address: string) =>
        HttpClientRequest.get(`/support/address/${address}/info`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoAddressInfoSchema),
        ),
      addressRescan: (address: string) =>
        HttpClientRequest.get(`/support/address/${address}/rescan`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoAddressRescanSchema),
        ),
      xpubInfo: (xpub: string) =>
        HttpClientRequest.get(`/support/xpub/${xpub}/info`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoXpubInfoSchema),
        ),
      xpubImport: (params: {
        xpub: string;
        type: "new" | "restore";
        segwit: "bip49" | "bip84" | null;
        force: boolean | null;
      }) => {
        const bodyParams = {
          xpub: params.xpub,
          type: params.type,
          ...(params.segwit === null ? {} : { segwit: params.segwit }),
          ...(params.force === null ? {} : { force: params.force }),
        };

        return HttpClientRequest.post(`/xpub`).pipe(
          HttpClientRequest.bodyUrlParams(bodyParams),
          executeWithAuthRefresh(DojoApiSchema.DojoXpubImportSchema),
        );
      },
      xpubImportStatus: (xpub: string) =>
        HttpClientRequest.get(`/xpub/${xpub}/import/status`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoXpubImportStatusSchema),
        ),
      xpubRescan: (xpub: string, startidx: number, gap: number) =>
        HttpClientRequest.get(`/support/xpub/${xpub}/rescan`).pipe(
          HttpClientRequest.appendUrlParams({ startidx, gap }),
          executeWithAuthRefresh(DojoApiSchema.DojoXpubRescanSchema),
        ),
      xpubDelete: (xpub: string) =>
        HttpClientRequest.get(`/support/xpub/${xpub}/delete`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoXpubDeleteSchema),
        ),
      apiKeys: HttpClientRequest.get("/support/apikeys").pipe(
        executeWithAuthRefresh(DojoApiSchema.DojoApiKeysSchema),
      ),
      createApiKey: (params: { label: string; expiresAt: string }) =>
        HttpClientRequest.post("/support/apikey").pipe(
          HttpClientRequest.bodyJson(params),
          Effect.flatMap(
            executeWithAuthRefresh(DojoApiSchema.DojoApiKeyMutationSchema),
          ),
        ),
      updateApiKey: (
        apikey: string,
        params: { label: string; expiresAt: string; active: boolean },
      ) =>
        HttpClientRequest.patch(`/support/apikey/${apikey}`).pipe(
          HttpClientRequest.bodyJson(params),
          Effect.flatMap(
            executeWithAuthRefresh(DojoApiSchema.DojoApiKeyMutationSchema),
          ),
        ),
      deleteApiKey: (apikey: string) =>
        HttpClientRequest.delete(`/support/apikey/${apikey}`).pipe(
          executeWithAuthRefresh(DojoApiSchema.DojoApiKeyMutationSchema),
        ),
      walletInfo: (addressOrXpub: string) =>
        HttpClientRequest.get("/wallet").pipe(
          HttpClientRequest.appendUrlParams({ active: addressOrXpub }),
          executeWithAuthRefresh(DojoApiSchema.DojoWalletSchema),
        ),
    };
  }),
}) {}

const sample = <A>(arbitrary: Arbitrary.Arbitrary<A>) =>
  Arbitrary.sampleEffect(arbitrary, { count: 1 }).pipe(
    Effect.flatMap((values) =>
      EffectArray.matchLeft(values, {
        onEmpty: () => Effect.die(new Error("Mock Dojo API sample was empty")),
        onNonEmpty: (value) => Effect.succeed(value),
      }),
    ),
    Effect.orDie,
  );

const statusArbitrary = Arbitrary.schema(DojoApiSchema.DojoStatusSchema);
const pairingArbitrary = Arbitrary.schema(DojoApiSchema.DojoPairingSchema);
const feesArbitrary = Arbitrary.schema(DojoApiSchema.DojoFeesSchema);
const feeEstimatesArbitrary = Arbitrary.schema(
  DojoApiSchema.DojoFeeEstimatesSchema,
);
const pushTxArbitrary = Arbitrary.schema(DojoApiSchema.DojoPushTxSchema);
const blocksRescanArbitrary = Arbitrary.schema(
  DojoApiSchema.DojoBlocksRescanSchema,
);
const txInfoArbitrary = Arbitrary.schema(DojoApiSchema.DojoTxInfoSchema);
const addressInfoArbitrary = Arbitrary.schema(
  DojoApiSchema.DojoAddressInfoSchema,
);
const xpubInfoArbitrary = Arbitrary.schema(DojoApiSchema.DojoXpubInfoSchema);
const xpubImportStatusArbitrary = Arbitrary.schema(
  DojoApiSchema.DojoXpubImportStatusSchema,
);
const walletInfoArbitrary = Arbitrary.schema(DojoApiSchema.DojoWalletSchema);

export const DojoApiTest = Layer.succeed(DojoApi, {
  status: sample(statusArbitrary).pipe(Effect.delay(500)),
  pairingPayload: sample(pairingArbitrary).pipe(
    Effect.map((payload) => ({
      ...payload,
      pairing: {
        ...payload.pairing,
        url: "http://omgomgomgomgomgomgomgomgomgomgomgomg.onion/v2",
      },
    })),
  ),
  fees: sample(feesArbitrary),
  feeEstimates: sample(feeEstimatesArbitrary),
  pushTx: () => sample(pushTxArbitrary).pipe(Effect.delay(1000)),
  blocksRescan: (fromHeight, toHeight) =>
    sample(blocksRescanArbitrary).pipe(
      Effect.map((res) => ({ ...res, fromHeight, toHeight })),
      Effect.delay(5000),
    ),
  txInfo: () => sample(txInfoArbitrary).pipe(Effect.delay(2000)),
  addressInfo: (address) =>
    sample(addressInfoArbitrary).pipe(
      Effect.map((res) => ({ ...res, address })),
    ),
  addressRescan: () => Effect.succeed({ status: "ok" }),
  xpubInfo: (xpub) =>
    sample(xpubInfoArbitrary).pipe(Effect.map((res) => ({ ...res, xpub }))),
  xpubImport: () => Effect.succeed({ status: "ok" } as const),
  xpubImportStatus: () => sample(xpubImportStatusArbitrary),
  xpubRescan: () => Effect.succeed({ status: "ok" as const }),
  xpubDelete: () => Effect.succeed({ status: "ok" as const }),
  apiKeys: Effect.succeed([
    {
      apikeyID: 1,
      label: "Group 1",
      apikey: "2a5c8b0c471d4396a08a73881d2ef940",
      active: true,
      createdAt: "2026-01-10T09:30:00.000Z",
      expiresAt: "2027-01-10T09:30:00.000Z",
    },
  ]),
  createApiKey: () => Effect.succeed({ status: "ok" as const }),
  updateApiKey: () => Effect.succeed({ status: "ok" as const }),
  deleteApiKey: () => Effect.succeed({ status: "ok" as const }),
  walletInfo: () => sample(walletInfoArbitrary).pipe(Effect.delay(2000)),
});

const DojoApiLive = Layer.effect(DojoApi, DojoApi.make).pipe(
  Layer.provide(FetchHttpClient.layer),
);

export const DojoApiLayer = Layer.unwrap(
  ConfigService.pipe(
    Effect.map(({ USE_REAL_DATA }) =>
      USE_REAL_DATA ? DojoApiLive : DojoApiTest,
    ),
  ),
);
