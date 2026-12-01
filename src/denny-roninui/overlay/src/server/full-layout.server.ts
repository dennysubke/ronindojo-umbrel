import { Effect } from "effect";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { getRoninDojoTorAddressData } from "@/lib/get-ronindojo-tor-address.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";

export async function loadFullLayout(data: string) {
  await isUserAuthenticated(data);
  const {
    dojoUpgradeInProgressData,
    dockerPruneInProgressData,
    ronindojoHealthData,
    ronindojoUpdateStatusData,
    ronindojoTorAddressData,
    roninDojoVersion,
  } = await effectRuntime.runPromise(
    Effect.gen(function* () {
      const service = yield* PubSubService;

      return yield* Effect.all({
        dojoUpgradeInProgressData: service.getFromCache(
          "dojoUpgradeInProgress",
        ),
        dockerPruneInProgressData: service.getFromCache(
          "dockerPruneInProgress",
        ),
        ronindojoHealthData: service.getFromCache("ronindojoHealth"),
        ronindojoUpdateStatusData: service.getFromCache(
          "ronindojoUpdateStatus",
        ),
        ronindojoTorAddressData: getRoninDojoTorAddressData,
        roninDojoVersion: Effect.succeed("3.1.0"),
      });
    }).pipe(Effect.tapError((error) => Effect.logError(error))),
  );
  return {
    dojoUpgradeInProgressData,
    dockerPruneInProgressData,
    ronindojoHealthData,
    ronindojoUpdateStatusData,
    ronindojoTorAddressData,
    roninDojoVersion,
  };
}
