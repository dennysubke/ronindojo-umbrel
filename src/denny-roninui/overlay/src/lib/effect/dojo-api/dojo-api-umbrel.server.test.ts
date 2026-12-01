import assert from "node:assert/strict";
import test from "node:test";
import { ConfigProvider, Effect, Layer, Option } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { DojoApi } from "./dojo-api.server.ts";

const host = "denny-roninui_tor_1";
const wallet = "a".repeat(56) + ".onion";
const explorer = "http://" + "c".repeat(56) + ".onion";

for (const network of ["mainnet", "testnet"] as const) {
  test(`the bundled ${network} backend supplies its wallet onion, wallet key and database readiness`, async () => {
    const prefix = network === "mainnet" ? "/v2" : "/test/v2";
    let onion = wallet;
    const client = HttpClient.make((request) => {
      const url = new URL(request.url);
      assert.equal(url.hostname, host);
      function send(data: unknown) {
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, Response.json(data)),
        );
      }
      if (url.port === "8081") {
        assert.equal(url.pathname, "/onion");
        assert.equal(request.headers.authorization, undefined);
        return Effect.succeed(
          HttpClientResponse.fromWeb(request, new Response(onion)),
        );
      }
      assert.equal(url.port, "8080");
      if (url.pathname === prefix + "/auth/login") {
        assert.equal(request.method, "POST");
        assert.equal(request.body._tag, "Uint8Array");
        assert.equal(
          new TextDecoder().decode(request.body.body),
          "apikey=fixture-admin",
        );
        return send({
          authorizations: { access_token: "jwt", refresh_token: "refresh" },
        });
      }
      assert.equal(request.headers.authorization, "Bearer jwt");
      if (url.pathname === prefix + "/status") {
        return send({
          uptime: "18h",
          memory: "30 MiB",
          blocks: null,
          indexer: { type: "local_indexer", url: null, maxHeight: null },
        });
      }
      assert.equal(url.pathname, prefix + "/support/pairing");
      return send({
        pairing: { type: "dojo.api", version: "1.29.3", apikey: "wallet-key" },
        explorer: { type: "explorer.mempool", url: explorer },
      });
    });
    await Effect.runPromise(
      Effect.gen(function* () {
        const dojo = yield* DojoApi.make;
        const pairing = yield* dojo.pairingPayload;
        assert.deepEqual(pairing, {
          pairing: {
            type: "dojo.api",
            version: "1.29.3",
            apikey: "wallet-key",
            url: `http://${wallet}${prefix}`,
          },
          explorer: { type: "explorer.mempool", url: explorer },
        });
        const status = yield* dojo.status;
        assert.equal(status.blocks, null);
        onion = "notyetset.onion";
        assert.ok(Option.isNone(yield* Effect.option(dojo.pairingPayload)));
      }).pipe(
        Effect.provide(
          Layer.merge(
            ConfigProvider.layer(
              ConfigProvider.fromUnknown({
                DOJO_HOST: host,
                DOJO_NETWORK: network,
                DOJO_ADMIN_KEY: "fixture-admin",
              }),
            ),
            Layer.succeed(HttpClient.HttpClient, client),
          ),
        ),
      ),
    );
  });
}
