import { Config, Effect, Option } from "effect";
import { BitcoinRpcClient } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import { DojoApi } from "@/lib/effect/dojo-api/dojo-api.server";
import { readIndexerHeight } from "./electrum.server";

export const readServiceSnapshot = Effect.gen(function* () {
  const bitcoin = yield* BitcoinRpcClient;
  const dojo = yield* DojoApi;
  const [chain, tracker, indexer] = yield* Effect.all(
    [
      bitcoin.getblockchaininfo.pipe(
        Effect.timeout("5 seconds"),
        Effect.option,
      ),
      dojo.status.pipe(Effect.option),
      Effect.tryPromise(readIndexerHeight).pipe(Effect.option),
    ],
    { concurrency: "unbounded" },
  );
  return {
    chain: Option.getOrNull(chain),
    tracker: Option.getOrNull(tracker),
    indexer: Option.getOrNull(indexer),
  };
});

function serviceState(name: string, responding: boolean) {
  return {
    Names: ["/" + name],
    State: responding ? "running" : "unavailable",
    Status: responding ? "Responding to requests" : "Service did not respond",
  };
}

export const readServiceStates = Effect.gen(function* () {
  const { chain, tracker, indexer } = yield* readServiceSnapshot;
  const batchSupport = yield* Config.String("INDEXER_BATCH_SUPPORT").pipe(
    Effect.orElseSucceed(() => "inactive"),
  );
  return [
    serviceState("bitcoind", chain !== null),
    serviceState("nodejs", tracker !== null),
    serviceState("db", tracker?.blocks != null),
    serviceState(
      batchSupport === "active" ? "fulcrum" : "electrs",
      indexer !== null,
    ),
  ];
});
