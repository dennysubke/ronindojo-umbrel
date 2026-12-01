import {
  Activity,
  Bitcoin,
  Blocks,
  Copy,
  Database,
  Gauge,
  HardDrive,
  ListChecks,
  Radio,
} from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import { BitcoinCoreLastBlocks } from "@/features/dashboard/overview/_components/bitcoin-core-last-blocks";
import { statusBadgeClasses } from "@/features/dashboard/overview/_components/overview-panel";
import { copyText } from "@/lib/copy-text";
import type { Events } from "@/lib/effect/data-emitter.server";
import { formatBytes } from "@/lib/formatBytes";
import { useEventData } from "@/lib/sse-store";

type Props = {
  blockchainInfoData: Events["blockchainInfo"] | null;
  mempoolInfoData: Events["mempoolInfo"] | null;
  lastBlocksData: Events["lastBlocks"] | null;
  currentFeesData: Events["currentFees"] | null;
  containerState: string;
  containerStatus: string;
  initialNow: number;
};

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function formatPercent(value: number | null, digits = 2) {
  if (value === null || !Number.isFinite(value)) {
    return "--";
  }

  return `${clampPercent(value).toFixed(digits)}%`;
}

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "--";
  }

  return value.toString(10);
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 border-t border-sidebar-border/60 py-2.5 text-sm">
      <span className="shrink-0 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <div className="min-w-0 break-words text-right text-foreground tabular-nums">
        {value}
      </div>
    </div>
  );
}

function BestBlockHash({ hash }: { hash: string | null | undefined }) {
  const handleCopyHash = useCallback(async () => {
    if (!hash) {
      return;
    }

    try {
      await copyText(hash);
      toast.success("Best block hash copied to clipboard");
    } catch {
      toast.error("Failed to copy best block hash");
    }
  }, [hash]);

  if (!hash) {
    return "--";
  }

  return (
    <div className="flex min-w-0 items-center justify-end gap-2">
      <span className="block min-w-0 max-w-80 truncate font-mono leading-5">
        {hash}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        className="cursor-pointer hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        aria-label="Copy best block hash"
        onClick={handleCopyHash}
      >
        <Copy />
      </Button>
    </div>
  );
}

function MetricTile({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  detail: ReactNode;
}) {
  return (
    <div className="flex h-full min-w-0 flex-col gap-4 rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
      <div className="flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
          {icon}
        </div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="font-heading text-3xl leading-none text-foreground tabular-nums">
        {value}
      </p>
      <p className="text-sm leading-6 text-muted-foreground">{detail}</p>
    </div>
  );
}

function FeeTile({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}) {
  return (
    <div className="px-3 text-center first:pl-0 last:pr-0">
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 font-heading text-2xl text-foreground tabular-nums">
        {value === undefined ? "--" : value.toString(10)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">sat/vB</p>
    </div>
  );
}

export function BitcoinCoreDetails(props: Props) {
  const blockchainInfo = useEventData(
    "blockchainInfo",
    props.blockchainInfoData,
  );
  const mempoolInfo = useEventData("mempoolInfo", props.mempoolInfoData);
  const lastBlocks = (
    useEventData("lastBlocks", props.lastBlocksData) ?? []
  ).slice(0, 3);
  const currentFees = useEventData("currentFees", props.currentFeesData);

  const containerState = props.containerState.toLowerCase();
  const isRunning = containerState === "running";
  const runtimeLabel = isRunning ? "Responding" : "Unavailable";
  const verificationProgress =
    blockchainInfo === null
      ? null
      : clampPercent(blockchainInfo.verificationprogress * 100);
  const isSynced =
    blockchainInfo !== null &&
    !blockchainInfo.initialblockdownload &&
    (verificationProgress ?? 0) >= 99.99;
  const syncLabel =
    blockchainInfo === null ? "Unavailable" : isSynced ? "Synced" : "Syncing";
  const ibdLabel =
    blockchainInfo === null
      ? "--"
      : blockchainInfo.initialblockdownload
        ? "Active"
        : "Complete";
  const syncBadgeTone =
    blockchainInfo === null ? "warning" : isSynced ? "good" : "warning";
  const runningBadgeClass = isRunning
    ? statusBadgeClasses("good")
    : statusBadgeClasses("critical");
  const syncBadgeClass = statusBadgeClasses(syncBadgeTone);
  const mempoolUsage = mempoolInfo?.usage ?? null;
  const mempoolMax = mempoolInfo?.maxmempool ?? null;
  const mempoolPercent =
    mempoolUsage !== null && mempoolMax !== null && mempoolMax > 0
      ? (mempoolUsage / mempoolMax) * 100
      : null;

  return (
    <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <SurfaceCard className="h-full xl:col-span-2">
        <SurfaceHeader
          title="Core status"
          description="Runtime state, block height, sync verification, and initial block download status."
          icon={<Bitcoin className="size-4" />}
          action={
            <Badge variant="outline" className={runningBadgeClass}>
              {runtimeLabel}
            </Badge>
          }
        />
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 md:grid-cols-3">
            <MetricTile
              icon={<Radio className="size-4" />}
              label="State"
              value={runtimeLabel}
              detail={props.containerStatus}
            />
            <MetricTile
              icon={<Blocks className="size-4" />}
              label="Current height"
              value={formatNumber(blockchainInfo?.blocks)}
              detail={`Headers: ${formatNumber(blockchainInfo?.headers)}`}
            />
            <MetricTile
              icon={<ListChecks className="size-4" />}
              label="IBD status"
              value={ibdLabel}
              detail="Initial block download"
            />
          </div>

          <div className="rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Blockchain verification
              </p>
              <Badge variant="outline" className={syncBadgeClass}>
                {syncLabel}
              </Badge>
            </div>
            <Progress value={verificationProgress ?? 0} className="mt-4 gap-2">
              <ProgressLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Progress
              </ProgressLabel>
              <ProgressValue className="text-xs">
                {() => formatPercent(verificationProgress)}
              </ProgressValue>
            </Progress>
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Mempool"
          description="Current transaction count and memory usage."
          icon={<Activity className="size-4" />}
        />
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricTile
              icon={<Database className="size-4" />}
              label="TX count"
              value={formatNumber(mempoolInfo?.size)}
              detail="Transactions in mempool"
            />
            <MetricTile
              icon={<HardDrive className="size-4" />}
              label="Mempool size"
              value={formatBytes(mempoolUsage, "MB")}
              detail="Memory used by mempool"
            />
          </div>
          <Progress value={mempoolPercent ?? 0} className="gap-2">
            <ProgressLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Mempool allocation
            </ProgressLabel>
            <ProgressValue className="text-xs">
              {() => formatPercent(mempoolPercent)}
            </ProgressValue>
          </Progress>
          <div>
            <DetailRow
              label="Max mempool"
              value={formatBytes(mempoolMax, "MB")}
            />
            <DetailRow
              label="Loaded"
              value={
                mempoolInfo === null ? "--" : mempoolInfo.loaded ? "Yes" : "No"
              }
            />
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Chain data"
          description="Local chain state and storage footprint."
          icon={<HardDrive className="size-4" />}
        />
        <CardContent className="flex flex-col gap-5">
          <div className="rounded-xl border border-primary/20 bg-primary/8 p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Size on disk
            </p>
            <p className="mt-4 font-heading text-4xl leading-none text-foreground tabular-nums">
              {formatBytes(blockchainInfo?.size_on_disk ?? null, "GB")}
            </p>
          </div>
          <div>
            <DetailRow label="Network" value={blockchainInfo?.chain ?? "--"} />
            <DetailRow
              label="Best block"
              value={<BestBlockHash hash={blockchainInfo?.bestblockhash} />}
            />
            <DetailRow
              label="Pruned"
              value={
                blockchainInfo === null
                  ? "--"
                  : blockchainInfo.pruned
                    ? "Yes"
                    : "No"
              }
            />
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Recommended fees"
          description="Current Dojo fee targets for Bitcoin transactions."
          icon={<Gauge className="size-4" />}
        />
        <CardContent>
          <div className="grid grid-cols-3 divide-x divide-sidebar-border/60 rounded-xl border border-sidebar-border/70 bg-background/25 p-3">
            <FeeTile label="24 blocks" value={currentFees?.["24"]} />
            <FeeTile label="6 blocks" value={currentFees?.["6"]} />
            <FeeTile label="2 blocks" value={currentFees?.["2"]} />
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Latest blocks"
          description="The three most recent Bitcoin Core block headers."
          icon={<Blocks className="size-4" />}
        />
        <CardContent>
          <BitcoinCoreLastBlocks
            blocks={lastBlocks}
            initialNow={props.initialNow}
          />
        </CardContent>
      </SurfaceCard>
    </section>
  );
}
