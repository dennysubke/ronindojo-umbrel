import { Duration, Effect, Layer, PubSub, Queue, Ref, Schedule } from "effect";

import { BitcoinRpcClient } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import type { GetBlockHeader } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-schema";
import { PubSubService } from "@/lib/effect/data-emitter.server";

export const bitcoindLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { pubsub } = yield* PubSubService;
    const rpcClient = yield* BitcoinRpcClient;
    const lastBlockhash = yield* Ref.make<string>("");
    const blockhashQueue = yield* Queue.sliding<string>(1);

    yield* rpcClient.getblockchaininfo.pipe(
      Effect.tap((blockchainInfo) =>
        PubSub.publish(pubsub, {
          event: "data",
          id: "blockchainInfo",
          data: blockchainInfo,
        }),
      ),
      Effect.tap((blockchainInfo) =>
        Ref.get(lastBlockhash).pipe(
          Effect.flatMap((prevBlockHash) =>
            prevBlockHash !== blockchainInfo.bestblockhash
              ? Effect.zip(
                  Ref.set(lastBlockhash, blockchainInfo.bestblockhash),
                  Queue.offer(blockhashQueue, blockchainInfo.bestblockhash),
                )
              : Effect.void,
          ),
        ),
      ),
      Effect.catch((error) =>
        Effect.logError("Error fetching blockchain info:", error),
      ),
      Effect.repeat(Schedule.spaced(Duration.seconds(5))),
      Effect.forkScoped,
    );

    yield* rpcClient.getmempoolinfo.pipe(
      Effect.tap((mempoolInfo) =>
        PubSub.publish(pubsub, {
          event: "data",
          id: "mempoolInfo",
          data: mempoolInfo,
        }),
      ),
      Effect.catch((error) =>
        Effect.logError("Error fetching mempool info:", error),
      ),
      Effect.repeat(Schedule.spaced(Duration.seconds(5))),
      Effect.forkScoped,
    );

    const getBlockHeaderSequence = (
      blockhash: string,
      headers: GetBlockHeader[] = [],
    ): Effect.Effect<
      GetBlockHeader[],
      Effect.Error<ReturnType<typeof rpcClient.getblockheader>>
    > =>
      rpcClient
        .getblockheader(blockhash)
        .pipe(
          Effect.flatMap((blockheader) =>
            headers.length === 2 || !blockheader.previousblockhash
              ? Effect.succeed([...headers, blockheader])
              : getBlockHeaderSequence(blockheader.previousblockhash, [
                  ...headers,
                  blockheader,
                ]),
          ),
        );

    yield* Queue.take(blockhashQueue).pipe(
      Effect.flatMap((blockhash) => getBlockHeaderSequence(blockhash)),
      Effect.tap((headers) =>
        PubSub.publish(pubsub, {
          event: "data",
          id: "lastBlocks",
          data: headers,
        }),
      ),
      Effect.catch((error) =>
        Effect.logError("Error fetching block header sequence:", error),
      ),
      Effect.forever,
      Effect.forkScoped,
    );
  }),
);
