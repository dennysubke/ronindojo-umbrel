import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Blocks, HardDrive, LayoutDashboard } from "lucide-react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { CardContent } from "@/components/ui/card";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import { ChainActivityCard } from "@/features/dashboard/overview/_components/chain-activity-card";
import {
  BitcoinCoreOverview,
  DojoOverView,
  IndexerOverview,
} from "@/features/dashboard/overview/_components/core-sync-overviews";
import {
  AttentionCard,
  NodeHealthCard,
  nodeHealth,
} from "@/features/dashboard/overview/_components/overview-health-cards";
import {
  OverviewPanel,
  statusBadgeClasses,
} from "@/features/dashboard/overview/_components/overview-panel";
import { SystemInfoCard } from "@/features/dashboard/overview/_components/system-info-card";
import { formatBytes } from "@/lib/formatBytes";
import { loadPageData } from "@/server/page-data/_full.overview.server";

const getPageData = createServerFn({ method: "GET" }).handler(async () =>
  loadPageData(),
);

export const Route = createFileRoute("/_full/overview")({
  loader: () => getPageData(),
  head: () => ({ meta: [{ title: "Overview | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const snapshot = Route.useLoaderData();
  const metrics = useQuery({
    queryKey: ["umbrel", "overview"],
    queryFn: () => getPageData(),
    initialData: snapshot,
    staleTime: 5000,
    refetchInterval: 10000,
  });
  const { host, overviewData, initialNow } = metrics.data;
  const health = nodeHealth(
    overviewData.blockchainInfoData,
    overviewData.dojoStatusData,
  );
  const storage = host.storage;
  const diskPercent = storage?.usePercent ?? null;
  const storageWarning = storage !== null && storage.usePercent >= 85;
  return (
    <MotionContainer className="flex flex-col gap-6">
      <PageIntro
        title="Overview"
        description="Node health, sync progress, storage, and current activity."
        icon={<LayoutDashboard className="size-5" />}
      />

      {metrics.isError && (
        <p role="status" className="text-sm text-destructive">
          Refresh failed. Showing the last reading.
        </p>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <MotionItem>
          <NodeHealthCard health={health} />
        </MotionItem>

        <MotionItem>
          <AttentionCard
            health={health}
            tor={overviewData.torHealthData}
            storagePercent={storage?.usePercent ?? null}
          />
        </MotionItem>

        <MotionItem className="lg:col-span-2">
          <SurfaceCard>
            <SurfaceHeader
              title="Core sync"
              description="Bitcoin Core, Dojo tracker, and indexer progress."
              icon={<Blocks className="size-4" />}
            />
            <CardContent className="grid gap-4 lg:grid-cols-3">
              <BitcoinCoreOverview
                blockchainInfoData={overviewData.blockchainInfoData}
              />
              <DojoOverView
                blockchainInfoData={overviewData.blockchainInfoData}
                dojoStatusData={overviewData.dojoStatusData}
              />
              <IndexerOverview
                blockchainInfoData={overviewData.blockchainInfoData}
                dojoStatusData={overviewData.dojoStatusData}
              />
            </CardContent>
          </SurfaceCard>
        </MotionItem>

        <MotionItem className="lg:col-span-2">
          <SurfaceCard>
            <SurfaceHeader
              title="Storage status"
              description="Capacity of the Umbrel app data volume."
              icon={<HardDrive className="size-4" />}
            />
            <CardContent className="grid gap-4">
              <OverviewPanel
                icon={<HardDrive className="size-4" />}
                title="Data storage"
                value={
                  storage ? `${Math.round(diskPercent ?? 0)}%` : "Unavailable"
                }
                detail={
                  storage
                    ? `${formatBytes(storage.used, "GB")} / ${formatBytes(storage.total, "GB")}`
                    : "Volume usage unavailable"
                }
                meterValue={storage?.usePercent ?? null}
                warning={storageWarning}
                badge={
                  storage
                    ? {
                        label: storageWarning ? "Review" : "OK",
                        className: statusBadgeClasses(
                          storageWarning ? "warning" : "good",
                        ),
                      }
                    : undefined
                }
              />
            </CardContent>
          </SurfaceCard>
        </MotionItem>

        <MotionItem>
          <SystemInfoCard host={host} />
        </MotionItem>

        <MotionItem>
          <ChainActivityCard
            nextBlockFeesData={overviewData.nextBlockFeesData}
            lastBlocksData={overviewData.lastBlocksData}
            initialNow={initialNow}
          />
        </MotionItem>
      </div>
    </MotionContainer>
  );
}
