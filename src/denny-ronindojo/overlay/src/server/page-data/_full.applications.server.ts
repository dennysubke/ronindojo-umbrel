import { Effect } from "effect";
import type { BlockExplorerType } from "@/features/dashboard/overview/_components/block-explorer-card";
import { DojoVersionsService } from "@/lib/data/versions.server";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";
import { getUmbrelAppIds } from "@/server/umbrel-app-ids.server";

const unavailable = "Unavailable";

function onionHostname(value: string | undefined) {
  return value && /^[a-z2-7]{56}\.onion$/i.test(value) ? value : undefined;
}

function hostPort(host: string | undefined, port: string | undefined) {
  if (
    !host ||
    !port ||
    !/^\d+$/.test(port) ||
    Number(port) < 1 ||
    Number(port) > 65535
  ) {
    return unavailable;
  }
  return `${host}:${port}`;
}

export async function loadPageData() {
  await isUserAuthenticated("/applications");

  const { blockchainInfoData, dojoStatusData, versions } =
    await effectRuntime.runPromise(
      Effect.gen(function* () {
        const pubsub = yield* PubSubService;
        return yield* Effect.all({
          blockchainInfoData: pubsub.getFromCache("blockchainInfo"),
          dojoStatusData: pubsub.getFromCache("dojoStatus"),
          versions: DojoVersionsService,
        });
      }),
    );

  const indexerMode = process.env.UMBREL_DOJO_INDEXER_BATCH_SUPPORT;
  const initialServerType: "Fulcrum" | "Electrs" | "--" =
    indexerMode === "active"
      ? "Fulcrum"
      : indexerMode === "inactive"
        ? "Electrs"
        : "--";
  const explorer = onionHostname(process.env.UMBREL_MEMPOOL_ONION);
  const indexer = onionHostname(process.env.UMBREL_ELECTRUM_ONION);
  const blockExplorerType: BlockExplorerType = "Mempool Space";

  return {
    appData: {
      blockchainInfoData,
      dojoStatusData,
      versions: { ...versions },
      initialServerType,
      mempoolInstalled: getUmbrelAppIds().mempoolInstalled,
      blockExplorerType,
      blockExplorerOnionUrl: explorer ? `http://${explorer}` : unavailable,
      indexerTorAddress: hostPort(indexer, process.env.UMBREL_ELECTRUM_PORT),
      localAddress: hostPort(
        process.env.UMBREL_LAN_HOST,
        process.env.UMBREL_ELECTRUM_PORT,
      ),
    },
  };
}
