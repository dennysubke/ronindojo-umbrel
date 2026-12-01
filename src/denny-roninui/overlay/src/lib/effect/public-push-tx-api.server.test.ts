import assert from "node:assert/strict";
import test from "node:test";
import { ConfigProvider, Effect, Layer } from "effect";
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http";
import {
  PublicPushTxApi,
  PublicPushTxApiLayer,
  PublicPushTxError,
} from "./public-push-tx-api.server.ts";
import { HexString } from "./schemas.ts";

const tx = HexString.make("0102abcd");
const txid = "a".repeat(64);

const withClient = <A, E>(
  program: Effect.Effect<A, E, PublicPushTxApi>,
  client: HttpClient.HttpClient,
  environment: Record<string, string> = { BITCOIN_NETWORK: "mainnet" },
) =>
  program.pipe(
    Effect.provide(
      Layer.effect(PublicPushTxApi, PublicPushTxApi.make).pipe(
        Layer.provide(
          Layer.merge(
            Layer.succeed(HttpClient.HttpClient, client),
            ConfigProvider.layer(ConfigProvider.fromUnknown(environment)),
          ),
        ),
      ),
    ),
    Effect.runPromise,
  );

test("public providers receive plain hex POSTs and return trimmed transaction IDs", async () => {
  await Promise.all(
    (["mempool", "blockstream"] as const).map(async (provider) => {
      let calls = 0;
      const client = HttpClient.make((request) => {
        calls += 1;
        assert.equal(
          request.url,
          provider === "mempool"
            ? "https://mempool.space/api/tx"
            : "https://blockstream.info/api/tx",
        );
        assert.equal(request.method, "POST");
        assert.equal(request.headers["content-type"], "text/plain");
        assert.equal(request.headers["user-agent"], "curl/8.7.1");
        assert.equal(request.headers.accept, "*/*");
        assert.equal(request.headers["content-length"], String(tx.length));
        assert.equal(request.headers.authorization, undefined);
        assert.equal(request.body._tag, "Uint8Array");
        assert.equal(new TextDecoder().decode(request.body.body), tx);
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, new Response(` ${txid}\n`)),
        );
      });

      assert.equal(
        await withClient(
          PublicPushTxApi.use((api) => api.pushTx(provider, tx)),
          client,
        ),
        txid,
      );
      assert.equal(calls, 1);
    }),
  );
});

for (const network of [
  "testnet",
  "testnet4",
  "signet",
  "regtest",
  "unknown",
  "",
  undefined,
]) {
  test(`public providers send no requests when network is ${JSON.stringify(network)}`, async () => {
    const environment: Record<string, string> =
      network === undefined ? {} : { BITCOIN_NETWORK: network };
    let calls = 0;
    const client = HttpClient.make((request) => {
      calls += 1;
      return Effect.succeed(
        HttpClientResponse.fromWeb(request, new Response(txid)),
      );
    });
    await Promise.all(
      (["mempool", "blockstream"] as const).map(async (provider) => {
        const result = await withClient(
          PublicPushTxApi.use((api) => api.pushTx(provider, tx)).pipe(
            Effect.result,
          ),
          client,
          environment,
        );
        assert.equal(result._tag, "Failure");
        assert.ok(result.failure instanceof PublicPushTxError);
        assert.match(
          result.failure.message,
          /requires a Bitcoin Node configured for mainnet/,
        );
      }),
    );
    assert.equal(calls, 0);
  });
}

test("provider rejection details are preserved and redirects are not followed", async () => {
  await Promise.all(
    [400, 429, 500, 302].map(async (status) => {
      let calls = 0;
      const client = HttpClient.make((request) => {
        calls += 1;
        return Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response("Transaction rejected", { status }),
          ),
        );
      });
      const result = await withClient(
        PublicPushTxApi.use((api) => api.pushTx("blockstream", tx)).pipe(
          Effect.result,
        ),
        client,
      );
      assert.equal(result._tag, "Failure");
      assert.ok(result.failure instanceof PublicPushTxError);
      assert.match(
        result.failure.message,
        new RegExp(`blockstream.info.*HTTP ${status}.*Transaction rejected`),
      );
      assert.equal(calls, 1);
    }),
  );
});

test("a successful HTTP status with an invalid transaction ID is a failure", async () => {
  const client = HttpClient.make((request) =>
    Effect.succeed(
      HttpClientResponse.fromWeb(request, new Response("not-a-txid")),
    ),
  );
  const result = await withClient(
    PublicPushTxApi.use((api) => api.pushTx("mempool", tx)).pipe(Effect.result),
    client,
  );
  assert.equal(result._tag, "Failure");
  assert.match(result.failure.message, /invalid transaction ID/);
});

test("Tor transport failures do not retry or fall back to another provider", async () => {
  let calls = 0;
  const client = HttpClient.make((request) => {
    calls += 1;
    return Effect.fail(
      new HttpClientError.HttpClientError({
        reason: new HttpClientError.TransportError({
          request,
          cause: new Error("ECONNREFUSED"),
        }),
      }),
    );
  });
  const result = await withClient(
    PublicPushTxApi.use((api) => api.pushTx("mempool", tx)).pipe(Effect.result),
    client,
  );
  assert.equal(result._tag, "Failure");
  assert.match(
    result.failure.message,
    /mempool\.space.*Tor.*Umbrel Tor service/,
  );
  assert.equal(calls, 1);
});

test("demo mode simulates public broadcasts without making HTTP requests", async () => {
  const result = await Effect.runPromise(
    PublicPushTxApi.use((api) => api.pushTx("mempool", tx)).pipe(
      Effect.provide(
        PublicPushTxApiLayer.pipe(
          Layer.provide(
            ConfigProvider.layer(
              ConfigProvider.fromUnknown({ USE_REAL_DATA: false }),
            ),
          ),
        ),
      ),
    ),
  );
  assert.match(result, /^[a-f0-9]{64}$/);
});
