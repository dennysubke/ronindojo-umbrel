import { Effect } from "effect";
import { BitcoinRpcClient } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { DojoApi } from "@/lib/effect/dojo-api/dojo-api.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";
import { getHostMetrics } from "@/server/umbrel-host-metrics.server";

export async function loadPageData() {
  await isUserAuthenticated("/overview");
  const [host, overviewData] = await Promise.all([
    getHostMetrics(),
    effectRuntime.runPromise(
      Effect.all(
        {
          blockchainInfoData: BitcoinRpcClient.use(
            (rpc) => rpc.getblockchaininfo,
          ).pipe(
            Effect.timeout("4 seconds"),
            Effect.orElseSucceed(() => null),
          ),
          dojoStatusData: DojoApi.use((dojo) => dojo.status).pipe(
            Effect.timeout("4 seconds"),
            Effect.orElseSucceed(() => null),
          ),
          lastBlocksData: PubSubService.use((service) =>
            service.getFromCache("lastBlocks"),
          ),
          nextBlockFeesData: PubSubService.use((service) =>
            service.getFromCache("nextBlockFees"),
          ),
          torHealthData: PubSubService.use((service) =>
            service.getFromCache("torHealth"),
          ),
        },
        { concurrency: "unbounded" },
      ),
    ),
  ]);
  return { host, overviewData, initialNow: Date.now() };
}
