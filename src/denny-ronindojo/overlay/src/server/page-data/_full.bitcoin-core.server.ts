import { DateTime, Effect } from "effect";
import { BitcoinRpcClient } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { readServiceStates } from "@/lib/umbrel/service-status.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";

const getContainerName = (names: string[]) =>
  names[0]?.replace(/^\//, "") ?? "";

export async function loadPageData() {
  await isUserAuthenticated("/overview");

  const bitcoinCoreData = await effectRuntime.runPromise(
    Effect.all(
      {
        dashboardData: PubSubService.pipe(
          Effect.flatMap((service) =>
            Effect.all({
              blockchainInfoData: service.getFromCache("blockchainInfo"),
              mempoolInfoData: service.getFromCache("mempoolInfo"),
              lastBlocksData: service.getFromCache("lastBlocks"),
              currentFeesData: service.getFromCache("currentFees"),
            }),
          ),
        ),
        dockerContainersData: readServiceStates,
        network: BitcoinRpcClient.use((rpc) => rpc.getnetworkinfo).pipe(
          Effect.timeout("5 seconds"),
          Effect.orElseSucceed(() => null),
        ),
      },
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map(({ dashboardData, dockerContainersData, network }) => {
        const bitcoindContainer = dockerContainersData.find(
          (container) => getContainerName(container.Names) === "bitcoind",
        );

        const address = network?.localaddresses?.find((item) =>
          /^[a-z2-7]{56}\.onion$/.test(item.address),
        );
        return {
          ...dashboardData,
          bitcoinVersion: network?.subversion.replaceAll(/^\/|\/$/g, "") ?? "—",
          containerState:
            bitcoindContainer?.State ?? (network ? "running" : "unknown"),
          containerStatus:
            bitcoindContainer?.Status ??
            (network ? "RPC connected" : "Unavailable"),
          bitcoinCoreOnionAddress: address
            ? `${address.address}:${address.port}`
            : null,
        };
      }),
      Effect.tapError((error) => Effect.logError(error)),
    ),
  );

  const initialNow = DateTime.toEpochMillis(
    await effectRuntime.runPromise(DateTime.now),
  );

  const bitcoinAppId =
    process.env.UMBREL_BITCOIN_APP_ID === "bitcoin-knots"
      ? "bitcoin-knots"
      : "bitcoin";
  return { bitcoinCoreData, bitcoinAppId, initialNow };
}
