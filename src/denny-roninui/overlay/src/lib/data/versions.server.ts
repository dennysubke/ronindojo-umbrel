import { Config, Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";

// Umbrel manages component versions independently. The Dojo and Bitcoin
// pages query the active services when opened; private manifests aren't mounted.
export class DojoVersionsService extends Context.Service<DojoVersionsService>()(
  "DojoVersionsService",
  {
    make: Effect.succeed({
      DOJO_VERSION_TAG: "—",
      DOJO_BITCOIND_VERSION_TAG: "—",
      DOJO_TOR_VERSION_TAG: "—",
      DOJO_EXPLORER_VERSION_TAG: "—",
      DOJO_ELECTRS_VERSION_TAG: "—",
      DOJO_FULCRUM_VERSION_TAG: "—",
      MEMPOOL_WEB_VERSION_TAG: "—",
    }),
  },
) {
  static readonly layer = Layer.effect(this, this.make);
}

export const getDojoVersion = Effect.gen(function* () {
  const host = yield* Config.String("DOJO_HOST");
  const client = HttpClient.filterStatusOk(yield* HttpClient.HttpClient);
  const response = yield* client.get(`http://${host}:8081/js/conf.js`);
  const config = yield* response.text;
  // Only return the published version. The script also carries an administrator credential.
  return (
    /^\s*dojoVersion:\s*"([a-z0-9._+-]{1,80})"/im.exec(config)?.[1] ?? null
  );
}).pipe(
  Effect.provide(FetchHttpClient.layer),
  Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),
  Effect.timeout("3 seconds"),
  Effect.orElseSucceed(() => null),
);
