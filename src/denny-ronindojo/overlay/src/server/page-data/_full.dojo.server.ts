import { Effect } from "effect";
import { getDojoVersion } from "@/lib/data/versions.server";
import { getDockerContainerLabel } from "@/lib/docker-container-labels";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { DojoApi } from "@/lib/effect/dojo-api/dojo-api.server";
import { effectRuntime } from "@/lib/effect/effect-runtime.server";
import { readServiceStates } from "@/lib/umbrel/service-status.server";
import { isUserAuthenticated } from "@/server/protected-entry.server";
import { getUmbrelAppIds } from "@/server/umbrel-app-ids.server";

const _maintenanceTools = [
  {
    href: "/dojo/maintenance/api-keys",
    title: "Manage API keys",
    group: "Maintenance",
    description: "Issue, disable, rotate, and revoke Dojo credentials.",
  },
  {
    href: "/dojo/maintenance/address",
    title: "Inspect address",
    group: "Maintenance",
    description: "Address details and wallet tracking.",
  },
  {
    href: "/dojo/maintenance/xpub",
    title: "Inspect XPUB",
    group: "Maintenance",
    description: "XPUB status, import, and rescan tracking.",
  },
  {
    href: "/dojo/maintenance/transaction",
    title: "Inspect transaction",
    group: "Maintenance",
    description: "Transaction lookup through the Dojo API.",
  },
  {
    href: "/dojo/maintenance/rescan",
    title: "Rescan blocks",
    group: "Maintenance",
    description: "Rebuild tracking data for a height range.",
  },
] as const;

const _utilities = [
  {
    href: "/dojo/utilities/push-tx",
    title: "Broadcast transaction",
    group: "Utility",
    description: "Push a raw transaction through Dojo.",
  },
  {
    href: "/dojo/utilities/boltzmann",
    title: "Analyze transaction",
    group: "Utility",
    description: "Run Boltzmann privacy analysis.",
  },
] as const;

const containerPriority: readonly string[] = [
  "nodejs",
  "bitcoind",
  "db",
  "tor",
  "explorer",
  "fulcrum",
  "electrs",
  "soroban",
  "nginx",
  "mempool_api",
  "mempool_db",
  "mempool_web",
];

const coreContainerNames = new Set(["nodejs", "bitcoind", "db", "tor"]);

const getContainerName = (names: string[]) =>
  names[0]?.replace(/^\//, "") ?? "";

const getDojoMaintenanceToolUrl = (pairingUrl: string) =>
  new URL("/admin/", pairingUrl).href;

export async function loadPageData() {
  await isUserAuthenticated("/dojo");

  const dojoData = await effectRuntime.runPromise(
    Effect.all(
      {
        dashboardData: PubSubService.pipe(
          Effect.flatMap((service) =>
            Effect.all({
              blockchainInfoData: service.getFromCache("blockchainInfo"),
              dojoStatusData: service.getFromCache("dojoStatus"),
            }),
          ),
        ),
        dojoPairingData: DojoApi.pipe(
          Effect.flatMap((dojoApi) => dojoApi.pairingPayload),
          Effect.timeout("8 seconds"),
          Effect.orElseSucceed(() => null),
        ),
        dockerContainersData: readServiceStates,
        dojoVersion: getDojoVersion,
      },
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map(
        ({
          dashboardData,
          dojoPairingData,
          dockerContainersData,
          dojoVersion,
        }) => ({
          ...dashboardData,
          dojoPairingData,
          dockerContainersData,
          dojoVersion,
        }),
      ),
      Effect.tapError((error) => Effect.logError(error)),
    ),
  );

  const stoppedContainers = dojoData.dockerContainersData.filter(
    (container) => container.State.toLowerCase() !== "running",
  );

  const orderedContainers = dojoData.dockerContainersData.toSorted((a, b) => {
    const aName = getContainerName(a.Names);
    const bName = getContainerName(b.Names);
    const aRunning = a.State.toLowerCase() === "running";
    const bRunning = b.State.toLowerCase() === "running";

    if (aRunning !== bRunning) {
      return aRunning ? 1 : -1;
    }

    const aPriority = containerPriority.indexOf(aName);
    const bPriority = containerPriority.indexOf(bName);

    if (aPriority !== bPriority) {
      return (
        (aPriority === -1 ? Number.MAX_SAFE_INTEGER : aPriority) -
        (bPriority === -1 ? Number.MAX_SAFE_INTEGER : bPriority)
      );
    }

    return getDockerContainerLabel(aName).localeCompare(
      getDockerContainerLabel(bName),
    );
  });

  const coreContainers = orderedContainers.filter((container) =>
    coreContainerNames.has(getContainerName(container.Names)),
  );

  const supportingContainers = orderedContainers.filter(
    (container) => !coreContainerNames.has(getContainerName(container.Names)),
  );

  const runningCount = orderedContainers.length - stoppedContainers.length;

  const coreIssues = coreContainers.filter(
    (container) => container.State.toLowerCase() !== "running",
  ).length;

  const supportingIssueContainers = supportingContainers.filter(
    (container) => container.State.toLowerCase() !== "running",
  );

  const stackState = !orderedContainers.length
    ? "Unavailable"
    : coreIssues === 0
      ? "Stable"
      : coreIssues === 1
        ? "Degraded"
        : "Critical";

  const dojoMaintenanceToolUrl =
    dojoData.dojoPairingData === null
      ? null
      : getDojoMaintenanceToolUrl(dojoData.dojoPairingData.pairing.url);

  return {
    appId: getUmbrelAppIds().roninui,
    dojoData,
    stoppedContainers,
    orderedContainers,
    coreContainers,
    supportingContainers,
    runningCount,
    coreIssues,
    supportingIssueContainers,
    stackState,
    dojoMaintenanceToolUrl,
  };
}
