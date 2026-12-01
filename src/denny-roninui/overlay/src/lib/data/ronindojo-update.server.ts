import { Effect, Layer, PubSub, Schedule } from "effect";

import { PubSubService } from "@/lib/effect/data-emitter.server";
import { checkRoninDojoUpdate } from "@/lib/effect/ronindojo.server";

export const checkAndPublishRoninDojoUpdateStatus = Effect.gen(function* () {
  const { pubsub } = yield* PubSubService;
  const updateStatus = yield* checkRoninDojoUpdate;

  yield* PubSub.publish(pubsub, {
    event: "data",
    id: "ronindojoUpdateStatus",
    data: updateStatus,
  });

  return updateStatus;
});

export const ronindojoUpdateLayer = Layer.effectDiscard(
  checkAndPublishRoninDojoUpdateStatus.pipe(
    Effect.repeat(Schedule.spaced("10 minutes")),
    Effect.forkScoped,
  ),
);
