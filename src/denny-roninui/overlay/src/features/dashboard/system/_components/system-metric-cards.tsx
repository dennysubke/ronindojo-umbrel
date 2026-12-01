import {
  Cpu,
  EthernetPort,
  HardDrive,
  MemoryStick,
  Network,
} from "lucide-react";
import type { ReactNode } from "react";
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
import { formatBytes } from "@/lib/formatBytes";
import { setUmbrelAddress } from "@/lib/umbrel-owner-actions";
import type { getHostMetrics } from "@/server/umbrel-host-metrics.server";

type HostMetrics = Awaited<ReturnType<typeof getHostMetrics>>;

function clampProgress(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function formatPercent(value: number | null, digits = 0) {
  if (value === null || !Number.isFinite(value)) {
    return "--";
  }

  return `${value.toFixed(digits)}%`;
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 border-t border-sidebar-border/60 py-2.5 text-sm">
      <span className="shrink-0 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <span className="min-w-0 break-words text-right text-foreground tabular-nums">
        {value}
      </span>
    </div>
  );
}

function MetricProgress({
  label,
  value,
  valueLabel,
}: {
  label: string;
  value: number | null;
  valueLabel?: ReactNode;
}) {
  return (
    <Progress value={clampProgress(value)} className="gap-2">
      <ProgressLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </ProgressLabel>
      <ProgressValue className="text-xs">
        {() => valueLabel ?? formatPercent(value)}
      </ProgressValue>
    </Progress>
  );
}

export function SystemMetricCards({ host }: { host: HostMetrics }) {
  const { cpu, memory, storage } = host;
  const memoryUsage =
    memory && memory.total > 0 ? (memory.used / memory.total) * 100 : null;
  const swapUsage =
    memory && memory.swapTotal > 0
      ? (memory.swapUsed / memory.swapTotal) * 100
      : null;

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <SurfaceCard className="h-full lg:col-span-2">
        <SurfaceHeader
          title="Storage details"
          description="Capacity of the Umbrel app data volume."
          icon={<HardDrive className="size-4" />}
        />
        <CardContent>
          <div className="flex flex-col gap-4 rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
            <MetricProgress
              label="Data storage used"
              value={storage?.usePercent ?? null}
            />
            <div>
              <DetailRow
                label="Total"
                value={formatBytes(storage?.total ?? null, "GB")}
              />
              <DetailRow
                label="Used"
                value={formatBytes(storage?.used ?? null, "GB")}
              />
              <DetailRow
                label="Available"
                value={formatBytes(storage?.available ?? null, "GB")}
              />
            </div>
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="CPU details"
          description="Processor identity, live load, and thermal state."
          icon={<Cpu className="size-4" />}
          action={
            <Badge variant="outline">{cpu.logicalCores ?? "--"} cores</Badge>
          }
        />
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricProgress label="Load" value={cpu.loadPercent} />
            <MetricProgress
              label="Temperature"
              value={cpu.temperatureC}
              valueLabel={
                cpu.temperatureC === null
                  ? "--"
                  : `${cpu.temperatureC.toFixed(1)} °C`
              }
            />
          </div>
          <div>
            <DetailRow label="Processor model" value={cpu.model ?? "--"} />
            <DetailRow
              label="Physical cores"
              value={cpu.physicalCores ?? "--"}
            />
            <DetailRow
              label="Base speed"
              value={
                cpu.baseGHz === null ? "--" : cpu.baseGHz.toFixed(2) + " GHz"
              }
            />
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Memory details"
          description="RAM and swap allocation with live usage."
          icon={<MemoryStick className="size-4" />}
        />
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricProgress label="RAM used" value={memoryUsage} />
            <MetricProgress label="Swap used" value={swapUsage} />
          </div>
          <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
            <div>
              <DetailRow
                label="RAM total"
                value={formatBytes(memory?.total ?? null, "GB")}
              />
              <DetailRow
                label="RAM used"
                value={formatBytes(memory?.used ?? null, "GB")}
              />
              <DetailRow
                label="RAM free"
                value={formatBytes(memory?.free ?? null, "GB")}
              />
            </div>
            <div>
              <DetailRow
                label="Swap total"
                value={formatBytes(memory?.swapTotal ?? null, "GB")}
              />
              <DetailRow
                label="Swap used"
                value={formatBytes(memory?.swapUsed ?? null, "GB")}
              />
              <DetailRow
                label="Swap free"
                value={formatBytes(
                  memory ? memory.swapTotal - memory.swapUsed : null,
                  "GB",
                )}
              />
            </div>
          </div>
        </CardContent>
      </SurfaceCard>

      <SurfaceCard className="h-full">
        <SurfaceHeader
          title="Network details"
          description="LAN interface reported when the app started."
          icon={<Network className="size-4" />}
        />
        <CardContent className="flex flex-col gap-5">
          <div className="rounded-xl border border-primary/20 bg-primary/8 p-4">
            <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              <EthernetPort className="size-4 text-primary" />
              IPv4 address
            </p>
            <p className="mt-4 break-words font-heading text-4xl leading-none text-foreground tabular-nums">
              {host.lanIPv4 ?? "Unavailable"}
            </p>
          </div>
          <div>
            <DetailRow label="Hostname" value={host.hostname ?? "--"} />
            <DetailRow label="Interface" value={host.network?.name ?? "--"} />
            <DetailRow label="Type" value={host.network?.type ?? "--"} />
            <DetailRow label="Subnet" value={host.network?.subnet ?? "--"} />
            <DetailRow label="MAC" value={host.network?.mac ?? "--"} />
            {host.device && <DetailRow label="Device" value={host.device} />}
            <Button
              className="mt-3"
              size="sm"
              variant="outline"
              onClick={setUmbrelAddress}
            >
              Set dashboard address
            </Button>
          </div>
        </CardContent>
      </SurfaceCard>
    </section>
  );
}
