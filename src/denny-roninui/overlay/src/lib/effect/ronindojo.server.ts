import { Config, Effect } from "effect";

export const getConfiguredExplorer = Effect.succeed("mempool_space" as const);
export const getConfiguredIndexer = Config.String("INDEXER_BATCH_SUPPORT").pipe(
  Config.withDefault("inactive"),
  Config.map((batchSupport) =>
    batchSupport === "active" ? ("fulcrum" as const) : ("electrs" as const),
  ),
);
// Update detection runs in the owner's authenticated Umbrel dashboard.
export const checkRoninDojoUpdate: Effect.Effect<
  "check_failed" | "up_to_date" | "update_available"
> = Effect.succeed("check_failed" as const);
