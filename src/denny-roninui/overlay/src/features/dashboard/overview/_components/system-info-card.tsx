import { Duration } from "effect";
import { Cpu, Gauge, MemoryStick, Timer } from "lucide-react";
import { CardContent } from "@/components/ui/card";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { formatBytes } from "@/lib/formatBytes";
import type { getHostMetrics } from "@/server/umbrel-host-metrics.server";
import { SurfaceCard, SurfaceHeader } from "../../_components/surface-card";

type Props = { host: Awaited<ReturnType<typeof getHostMetrics>> };

export function SystemInfoCard({ host }: Props) {
  const { cpu, memory, uptimeSeconds } = host;
  const memPercentage = memory ? (100 * memory.used) / memory.total : null;
  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="System pulse"
        description="Live resource usage and uptime."
        icon={<Gauge className="size-4" />}
      />
      <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-x-6">
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
            <Progress value={cpu.loadPercent}>
              <ProgressLabel className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                <Cpu className="size-4 text-primary" />
                CPU load
              </ProgressLabel>
              <ProgressValue className="text-xs">
                {() =>
                  cpu.loadPercent === null
                    ? "--"
                    : `${cpu.loadPercent.toFixed(1)}%`
                }
              </ProgressValue>
            </Progress>
          </div>

          <div className="rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
            <Progress value={memPercentage}>
              <ProgressLabel className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                <MemoryStick className="size-4 text-primary" />
                Memory usage
              </ProgressLabel>
              <ProgressValue className="text-xs">
                {() =>
                  memory && memPercentage !== null
                    ? `${formatBytes(memory.used, "GB")} / ${formatBytes(memory.total, "GB")} (${memPercentage.toFixed(0)}%)`
                    : "--"
                }
              </ProgressValue>
            </Progress>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between border-t border-sidebar-border/60 py-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              <Cpu className="size-4 text-primary" />
              CPU temperature
            </span>
            <span className="font-heading text-xl text-foreground">
              {cpu.temperatureC === null
                ? "--"
                : `${cpu.temperatureC.toFixed(1)}°C`}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-sidebar-border/60 py-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              <Timer className="size-4 text-primary" />
              Uptime
            </span>
            <span className="font-heading text-lg text-foreground">
              {uptimeSeconds === null
                ? "--"
                : Duration.format(
                    Duration.seconds(Math.round(uptimeSeconds / 60) * 60),
                  )}
            </span>
          </div>
        </div>
      </CardContent>
    </SurfaceCard>
  );
}
