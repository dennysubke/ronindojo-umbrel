import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Boxes, ExternalLink, FileText, Wrench } from "lucide-react";
import { useCallback } from "react";
import { Dojo } from "@/components/icons/dojo";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import Link from "@/components/router-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { CardContent } from "@/components/ui/card";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import { SamouraiDojoCard } from "@/features/dashboard/overview/_components/samourai-dojo-card";
import { getDockerContainerLabel } from "@/lib/docker-container-labels";
import { openUmbrelSystem } from "@/lib/umbrel-system-links";
import { loadPageData } from "@/server/page-data/_full.dojo.server";

const maintenanceTools = [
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

const utilities = [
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

const dojoTools = [...maintenanceTools, ...utilities] as const;

const _containerPriority = [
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
] as const;

const _coreContainerNames = ["nodejs", "bitcoind", "db", "tor"] as const;

const containerDescriptions: Record<string, string> = {
  nodejs: "Dojo API and wallet-facing runtime.",
  bitcoind: "Bitcoin chain data and RPC source.",
  db: "Persistent backend state for Dojo.",
  tor: "Private network access and onion routing.",
  explorer: "Local block explorer surface.",
  fulcrum: "Electrum indexer for deep-wallet performance.",
  electrs: "Electrum indexer with lighter resource usage.",
  soroban: "Soroban messaging service.",
  nginx: "Edge routing and HTTP entrypoint.",
  mempool_api: "Mempool API backend.",
  mempool_db: "Mempool database layer.",
  mempool_web: "Mempool web frontend.",
};

const getContainerName = (names: string[]) =>
  names[0]?.replace(/^\//, "") ?? "";

const _getDojoMaintenanceToolUrl = (pairingUrl: string) =>
  pairingUrl.replace(/\/v2\/?$/, "");

const getPageData = createServerFn({ method: "GET" }).handler(async () =>
  loadPageData(),
);

export const Route = createFileRoute("/_full/dojo/")({
  loader: () => getPageData(),
  head: () => ({ meta: [{ title: "Dojo | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const {
    appId,
    dojoData,
    stoppedContainers,
    orderedContainers,
    coreContainers,
    supportingContainers,
    runningCount,
    supportingIssueContainers,
    stackState,
    dojoMaintenanceToolUrl,
  } = Route.useLoaderData();
  const openSettings = useCallback(
    () => openUmbrelSystem({ appSettings: appId }),
    [appId],
  );
  return (
    <MotionContainer className="space-y-6">
      <PageIntro
        title="Dojo"
        description="Runtime state, pairing, logs, settings, and Dojo tools."
        icon={<Dojo className="size-5" />}
        badges={
          <Badge variant="outline">Version {dojoData.dojoVersion ?? "—"}</Badge>
        }
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Link
              href="/logs/nodejs"
              className={buttonVariants({ variant: "outline" })}
            >
              <FileText className="size-4" />
              Dojo logs
            </Link>
            <Button variant="outline" onClick={openSettings}>
              Dojo settings
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 2xl:grid-cols-3">
        <div className="space-y-6 2xl:col-span-2">
          <MotionItem>
            <SamouraiDojoCard
              blockchainInfoData={dojoData.blockchainInfoData}
              dockerContainersData={dojoData.dockerContainersData}
              dojoStatusData={dojoData.dojoStatusData}
              dojoPairingData={dojoData.dojoPairingData}
              dojoMaintenanceToolUrl={dojoMaintenanceToolUrl}
            />
          </MotionItem>
        </div>

        <div className="space-y-6">
          <MotionItem>
            <SurfaceCard>
              <SurfaceHeader
                title="Stack health"
                icon={<Boxes className="size-4" />}
              />
              <CardContent className="space-y-5">
                <div className="grid grid-cols-3 gap-4 border-b border-sidebar-border/60 pb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Responding
                    </p>
                    <p className="mt-2 font-heading text-2xl text-foreground">
                      {runningCount}/{orderedContainers.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Attention
                    </p>
                    <p className="mt-2 font-heading text-2xl text-foreground">
                      {stoppedContainers.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Core path
                    </p>
                    <p className="mt-2 font-heading text-2xl text-foreground">
                      {stackState}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                    Core path
                  </p>
                  <div className="mt-3 divide-y divide-sidebar-border/60">
                    {coreContainers.map((container) => {
                      const isRunning =
                        container.State.toLowerCase() === "running";
                      const containerName = getContainerName(container.Names);

                      return (
                        <div
                          key={containerName}
                          className="flex items-start justify-between gap-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <div
                                className={
                                  isRunning
                                    ? "size-2 rounded-full bg-emerald-500"
                                    : "size-2 rounded-full bg-destructive"
                                }
                              />
                              <p className="text-sm font-medium text-foreground">
                                {getDockerContainerLabel(containerName)}
                              </p>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {containerDescriptions[containerName] ??
                                "Runtime service."}
                            </p>
                          </div>
                          <span
                            className={
                              isRunning
                                ? "shrink-0 text-sm text-emerald-500"
                                : "shrink-0 text-sm text-destructive"
                            }
                          >
                            {isRunning ? "Responding" : "Unavailable"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {supportingIssueContainers.length > 0 ? (
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Supporting issues
                    </p>
                    <div className="mt-3 divide-y divide-sidebar-border/60">
                      {supportingIssueContainers.map((container) => {
                        const containerName = getContainerName(container.Names);

                        return (
                          <div
                            key={containerName}
                            className="flex items-center justify-between gap-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm text-foreground">
                                {getDockerContainerLabel(containerName)}
                              </p>
                              <p className="mt-1 text-sm text-muted-foreground">
                                {containerDescriptions[containerName] ??
                                  "Supporting runtime service."}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm text-destructive">
                              Unavailable
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-emerald-500">
                    Supporting services are responding.
                  </p>
                )}

                {supportingContainers.length > 0 ? (
                  <details className="group rounded-2xl border border-sidebar-border/60 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium text-foreground transition-colors hover:text-primary">
                      Show all supporting services
                    </summary>
                    <div className="mt-3 divide-y divide-sidebar-border/60">
                      {supportingContainers.map((container) => {
                        const isRunning =
                          container.State.toLowerCase() === "running";
                        const containerName = getContainerName(container.Names);

                        return (
                          <div
                            key={containerName}
                            className="flex items-center justify-between gap-4 py-3"
                          >
                            <p className="min-w-0 text-sm text-foreground">
                              {getDockerContainerLabel(containerName)}
                            </p>
                            <span
                              className={
                                isRunning
                                  ? "shrink-0 text-sm text-emerald-500"
                                  : "shrink-0 text-sm text-destructive"
                              }
                            >
                              {isRunning ? "Responding" : "Unavailable"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                ) : null}
              </CardContent>
            </SurfaceCard>
          </MotionItem>
        </div>
      </div>

      <MotionItem>
        <SurfaceCard>
          <SurfaceHeader title="Tools" icon={<Wrench className="size-4" />} />
          <CardContent className="grid grid-cols-1 gap-x-6 md:grid-cols-2 2xl:grid-cols-3">
            {dojoTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex items-start justify-between gap-4 border-t border-sidebar-border/60 py-4 transition-colors duration-200 hover:text-foreground"
              >
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{tool.group}</p>
                  <p className="mt-1 font-heading text-lg text-foreground">
                    {tool.title}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {tool.description}
                  </p>
                </div>
                <ExternalLink className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </CardContent>
        </SurfaceCard>
      </MotionItem>
    </MotionContainer>
  );
}
