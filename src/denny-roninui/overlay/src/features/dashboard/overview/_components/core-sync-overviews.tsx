import { Bitcoin, Blocks, Database } from "lucide-react";
import type { Events } from "@/lib/effect/data-emitter.server";
import { OverviewPanel, statusBadgeClasses } from "./overview-panel";

type BitcoinCoreOverviewProps = {
  blockchainInfoData: Events["blockchainInfo"] | null;
};

type DojoOverviewProps = {
  blockchainInfoData: Events["blockchainInfo"] | null;
  dojoStatusData: Events["dojoStatus"] | null;
};

export function BitcoinCoreOverview({
  blockchainInfoData,
}: BitcoinCoreOverviewProps) {
  const blockchainInfo = blockchainInfoData;
  if (!blockchainInfo)
    return (
      <OverviewPanel
        icon={<Bitcoin className="size-4" />}
        title="Bitcoin Core"
        value="Unavailable"
        detail="Waiting for Bitcoin Core"
      />
    );
  const blockchainHeight = blockchainInfo.blocks;
  const verificationProgress = blockchainInfo.verificationprogress * 100;
  const bitcoinState =
    !blockchainInfo.initialblockdownload &&
    blockchainInfo.headers - blockchainInfo.blocks <= 3
      ? "Synced"
      : "Syncing";

  return (
    <OverviewPanel
      icon={<Bitcoin className="size-4" />}
      title="Bitcoin Core"
      value={`${verificationProgress.toFixed(2)}%`}
      statValue={blockchainHeight.toString(10)}
      detail={bitcoinState}
      meterValue={verificationProgress}
      badge={{
        label: bitcoinState,
        className: statusBadgeClasses(
          bitcoinState === "Synced" ? "good" : "warning",
        ),
      }}
    />
  );
}

export function DojoOverView({
  blockchainInfoData,
  dojoStatusData,
}: DojoOverviewProps) {
  const blockchainInfo = blockchainInfoData;
  const dojoStatus = dojoStatusData;
  if (
    !blockchainInfo ||
    dojoStatus?.blocks == null ||
    blockchainInfo.headers < 1
  )
    return (
      <OverviewPanel
        icon={<Blocks className="size-4" />}
        title="Dojo tracker"
        value="Unavailable"
        detail="Waiting for tracker and chain heights"
      />
    );
  const blockchainHeight = blockchainInfo.headers;
  const dojoHeight = dojoStatus.blocks;
  const dojoSyncProgress =
    blockchainHeight > 0
      ? Math.min(100, (dojoHeight / blockchainHeight) * 100)
      : 0;
  const dojoState =
    !blockchainInfo.initialblockdownload &&
    blockchainInfo.blocks - dojoHeight <= 3
      ? "Ready"
      : "Catching up";

  return (
    <OverviewPanel
      icon={<Blocks className="size-4" />}
      title="Dojo tracker"
      value={`${dojoSyncProgress.toFixed(2)}%`}
      statValue={dojoHeight.toString(10)}
      detail="Tracker sync progress"
      meterValue={dojoSyncProgress}
      badge={{
        label: dojoState,
        className: statusBadgeClasses(
          dojoState === "Ready" ? "good" : "warning",
        ),
      }}
    />
  );
}

export function IndexerOverview({
  blockchainInfoData,
  dojoStatusData,
}: DojoOverviewProps) {
  const blockchainInfo = blockchainInfoData;
  const dojoStatus = dojoStatusData;
  if (
    !blockchainInfo ||
    !dojoStatus ||
    blockchainInfo.headers < 1 ||
    dojoStatus.indexer.maxHeight === null
  )
    return (
      <OverviewPanel
        icon={<Database className="size-4" />}
        title="Indexer"
        value="Unavailable"
        detail="Waiting for indexer and chain heights"
      />
    );
  const blockchainHeight = blockchainInfo.headers;
  const indexerHeight = dojoStatus.indexer.maxHeight;
  const indexerSyncProgress =
    blockchainHeight > 0
      ? Math.min(100, (indexerHeight / blockchainHeight) * 100)
      : 0;
  const indexerState =
    !blockchainInfo.initialblockdownload &&
    blockchainInfo.blocks - indexerHeight <= 3
      ? "Ready"
      : "Catching up";

  return (
    <OverviewPanel
      icon={<Database className="size-4" />}
      title="Indexer"
      value={`${indexerSyncProgress.toFixed(2)}%`}
      statValue={indexerHeight.toString(10)}
      detail="Indexer sync progress"
      meterValue={indexerSyncProgress}
      badge={{
        label: indexerState,
        className: statusBadgeClasses(
          indexerState === "Ready" ? "good" : "warning",
        ),
      }}
    />
  );
}
