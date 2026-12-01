import { Effect, Layer, PubSub, Schedule } from "effect";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { readServiceSnapshot } from "@/lib/umbrel/service-status.server";

export type RoninDojoStatus = {
  dockerRunning: boolean;
  docker: {
    bitcoindRunning: boolean;
    nodejsRunning: boolean;
    indexerRunning: boolean;
  };
  dojo: {
    ibdFinished: boolean;
    dojoSynced: boolean;
    indexerSynced: boolean;
  };
};

export type RoninDojoHealth =
  | "OK"
  | "DOCKER_NOT_RUNNING"
  | "BITCOIND_NOT_RUNNING"
  | "NODEJS_NOT_RUNNING"
  | "INDEXER_NOT_RUNNING"
  | "IBD_NOT_FINISHED"
  | "DOJO_NOT_SYNCED"
  | "INDEXER_NOT_SYNCED";

export const ronindojoStatusLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { pubsub } = yield* PubSubService;
    yield* readServiceSnapshot.pipe(
      Effect.flatMap(({ chain, tracker, indexer }) => {
        const ibdFinished = chain !== null && !chain.initialblockdownload;
        const dojoSynced =
          !!chain &&
          tracker?.blocks != null &&
          tracker.blocks >= chain.blocks - 3;
        const indexerSynced =
          !!chain && indexer !== null && indexer >= chain.blocks - 3;
        // A service response establishes reachability, not the state of Docker itself.
        const status = {
          dockerRunning: chain !== null || tracker !== null || indexer !== null,
          docker: {
            bitcoindRunning: !!chain,
            nodejsRunning: !!tracker,
            indexerRunning: indexer !== null,
          },
          dojo: { ibdFinished, dojoSynced, indexerSynced },
        };
        let health: RoninDojoHealth = "OK";
        if (!chain) health = "BITCOIND_NOT_RUNNING";
        else if (!tracker) health = "NODEJS_NOT_RUNNING";
        else if (indexer === null) health = "INDEXER_NOT_RUNNING";
        else if (!ibdFinished) health = "IBD_NOT_FINISHED";
        else if (!dojoSynced) health = "DOJO_NOT_SYNCED";
        else if (!indexerSynced) health = "INDEXER_NOT_SYNCED";
        return Effect.all([
          PubSub.publish(pubsub, {
            event: "data",
            id: "ronindojoStatus",
            data: status,
          }),
          PubSub.publish(pubsub, {
            event: "data",
            id: "ronindojoHealth",
            data: health,
          }),
        ]);
      }),
      Effect.repeat(Schedule.spaced("10 seconds")),
      Effect.forkScoped,
    );
  }),
);
