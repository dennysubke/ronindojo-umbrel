import { Effect } from "effect";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { publicBroadcastsEnabled } from "@/lib/effect/public-push-tx-api.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";

export async function loadPageData() {
  await isUserAuthenticated("/dojo/utilities/push-tx");

  return await effectRuntime.runPromise(
    PubSubService.pipe(
      Effect.flatMap((service) =>
        Effect.all({
          ronindojoHealth: service.getFromCache("ronindojoHealth"),
          torHealth: service.getFromCache("torHealth"),
          publicBroadcastsEnabled,
        }),
      ),
      Effect.tapError((error) => Effect.logError(error)),
    ),
  );
}
