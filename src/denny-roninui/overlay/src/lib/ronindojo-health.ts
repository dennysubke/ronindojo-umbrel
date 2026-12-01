import type { RoninDojoHealth } from "@/lib/data/ronindojo-status.server";

export type RoninDojoHealthCopy = {
  label: string;
  message: string;
  severity: "healthy" | "warning" | "critical";
};

export const describeRoninDojoHealth = (
  health: RoninDojoHealth | null,
): RoninDojoHealthCopy => {
  switch (health) {
    case "DOCKER_NOT_RUNNING":
      return {
        label: "Docker is unavailable",
        message:
          "Docker appears to be unavailable. Restart the device or inspect the system before using RoninDojo services.",
        severity: "critical",
      };
    case "BITCOIND_NOT_RUNNING":
      return {
        label: "Bitcoin Core is unavailable",
        message:
          "Bitcoin Core did not answer the latest request. Node data and Dojo functionality will remain unavailable until it is started again.",
        severity: "critical",
      };
    case "NODEJS_NOT_RUNNING":
      return {
        label: "Dojo service is unavailable",
        message:
          "The Dojo API did not answer the latest request. Check the RoninDojo app logs in Umbrel.",
        severity: "critical",
      };
    case "INDEXER_NOT_RUNNING":
      return {
        label: "Indexer is unavailable",
        message:
          "The active Electrum server did not answer the latest request. Electrum access and Dojo-related indexing will remain incomplete until it recovers.",
        severity: "critical",
      };
    case "IBD_NOT_FINISHED":
      return {
        label: "Bitcoin Core is still syncing",
        message:
          "Initial block download is still in progress. This is expected on a new or resynced node.",
        severity: "warning",
      };
    case "DOJO_NOT_SYNCED":
      return {
        label: "Dojo is still syncing",
        message:
          "Dojo has not caught up with Bitcoin Core yet. Some wallet-related operations may remain unavailable.",
        severity: "warning",
      };
    case "INDEXER_NOT_SYNCED":
      return {
        label: "Indexer is still syncing",
        message:
          "The active Electrum indexer is behind the chain tip. Wallet clients may report incomplete history until it catches up.",
        severity: "warning",
      };
    case null:
      return {
        label: "Checking services",
        message: "Waiting for a response from Umbrel services.",
        severity: "warning",
      };
    default:
      return {
        label: "All core services are healthy",
        message: "RoninDojo core services appear to be running normally.",
        severity: "healthy",
      };
  }
};
