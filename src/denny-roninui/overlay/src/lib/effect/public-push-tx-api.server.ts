import { NodeHttpClient } from "@effect/platform-node";
import { Config, Context, Data, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { SocksProxyAgent } from "socks-proxy-agent";
import { umbrelTorProxyUrl } from "../umbrel/tor-proxy.server.ts";
import { type HexString, Sha256Hash } from "./schemas.ts";

type PublicPushTxProvider = "mempool" | "blockstream";

// Dojo maps several test chains to "testnet" and falls back to "mainnet"
// for unsupported settings. Only an explicit Bitcoin Node mainnet enables these APIs.
export const publicBroadcastsEnabled = Config.String("BITCOIN_NETWORK").pipe(
  Config.withDefault(""),
  Effect.map((network) => network === "mainnet"),
);

const endpoints = {
  mempool: "https://mempool.space/api/tx",
  blockstream: "https://blockstream.info/api/tx",
};

const providerNames = {
  mempool: "mempool.space",
  blockstream: "blockstream.info",
};

export class PublicPushTxError extends Data.TaggedError("PublicPushTxError")<{
  message: string;
}> {}

export const TorHttpClientLayer = NodeHttpClient.layerNodeHttpNoAgent.pipe(
  Layer.provide(
    Layer.effect(
      NodeHttpClient.HttpAgent,
      Effect.acquireRelease(
        // socks5h resolves the destination hostname through Tor as well.
        umbrelTorProxyUrl.pipe(Effect.map((url) => new SocksProxyAgent(url))),
        (agent) => Effect.sync(() => agent.destroy()),
      ).pipe(Effect.map((agent) => ({ http: agent, https: agent }))),
    ),
  ),
);

export class PublicPushTxApi extends Context.Service<PublicPushTxApi>()(
  "PublicPushTxApi",
  {
    make: Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const mainnet = yield* publicBroadcastsEnabled;

      return {
        pushTx: (provider: PublicPushTxProvider, tx: HexString) =>
          Effect.gen(function* () {
            if (!mainnet) {
              return yield* new PublicPushTxError({
                message:
                  "Public broadcasting requires a Bitcoin Node configured for mainnet. Use your Dojo for this network.",
              });
            }
            const response = yield* HttpClientRequest.post(
              endpoints[provider],
            ).pipe(
              HttpClientRequest.setHeader("user-agent", "curl/8.7.1"),
              HttpClientRequest.setHeader("accept", "*/*"),
              HttpClientRequest.bodyText(tx),
              client.execute,
            );
            const body = (yield* response.text).trim();

            if (response.status < 200 || response.status >= 300) {
              return yield* new PublicPushTxError({
                message: `${providerNames[provider]} rejected the transaction (HTTP ${response.status}): ${body || "No error details returned."}`,
              });
            }

            return yield* Schema.decodeEffect(Sha256Hash)(body).pipe(
              Effect.mapError(
                () =>
                  new PublicPushTxError({
                    message: `${providerNames[provider]} returned an invalid transaction ID.`,
                  }),
              ),
            );
          }).pipe(
            Effect.timeout("60 seconds"),
            Effect.catchTags({
              HttpClientError: () =>
                Effect.fail(
                  new PublicPushTxError({
                    message: `Could not reach ${providerNames[provider]} through Tor. Check your Umbrel Tor service.`,
                  }),
                ),
              TimeoutError: () =>
                Effect.fail(
                  new PublicPushTxError({
                    message: `The request to ${providerNames[provider]} through Tor timed out.`,
                  }),
                ),
            }),
          ),
      };
    }),
  },
) {}

const PublicPushTxApiLive = Layer.effect(
  PublicPushTxApi,
  PublicPushTxApi.make,
).pipe(Layer.provide(TorHttpClientLayer));

export const PublicPushTxApiLayer = Layer.unwrap(
  Config.Boolean("USE_REAL_DATA").pipe(
    Config.withDefault(true),
    Effect.map((useRealData) =>
      useRealData
        ? PublicPushTxApiLive
        : Layer.succeed(PublicPushTxApi, {
            pushTx: () =>
              Effect.succeed(Sha256Hash.make("0".repeat(64))).pipe(
                Effect.delay(1000),
              ),
          }),
    ),
    Effect.orDie,
  ),
);
