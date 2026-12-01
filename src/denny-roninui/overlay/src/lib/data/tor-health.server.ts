import { DateTime, Effect, Layer, PubSub, Schedule, Schema } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { TorHttpClientLayer } from "@/lib/effect/public-push-tx-api.server";

const TOR_HEALTH_CHECK_INTERVAL = "30 minutes";

export type TorHealth = {
  healthy: boolean | null;
  checkedAt: string;
  reason:
    | "OK"
    | "REQUEST_FAILED"
    | "TOR_NOT_CONFIRMED"
    | "CONNECTIVITY_UNAVAILABLE";
};

const checkTorExit = HttpClient.HttpClient.use((client) =>
  HttpClient.filterStatusOk(client)
    .get("https://check.torproject.org/api/ip")
    .pipe(
      Effect.flatMap(
        HttpClientResponse.schemaBodyJson(
          Schema.Struct({ IsTor: Schema.Boolean }),
        ),
      ),
      Effect.map((body) => body.IsTor),
    ),
).pipe(Effect.provide(TorHttpClientLayer), Effect.timeout("15 seconds"));

export const checkTorHealth = Effect.gen(function* () {
  const checkedAt = DateTime.formatIso(yield* DateTime.now);
  const healthy = yield* checkTorExit.pipe(Effect.orElseSucceed(() => null));
  return {
    healthy,
    checkedAt,
    reason:
      healthy === null
        ? "CONNECTIVITY_UNAVAILABLE"
        : healthy
          ? "OK"
          : "TOR_NOT_CONFIRMED",
  } satisfies TorHealth;
});

export const publishTorHealth = Effect.gen(function* () {
  const { pubsub } = yield* PubSubService;

  return yield* checkTorHealth.pipe(
    Effect.tap((torHealth) =>
      PubSub.publish(pubsub, {
        event: "data",
        id: "torHealth",
        data: torHealth,
      }),
    ),
  );
});

export const torHealthLayer = Layer.effectDiscard(
  publishTorHealth.pipe(
    Effect.repeat(Schedule.spaced(TOR_HEALTH_CHECK_INTERVAL)),
    Effect.forkScoped,
  ),
);
