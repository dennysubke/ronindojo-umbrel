import { Duration } from "effect";
import { Power, RefreshCw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import {
  confirmRestartInUmbrel,
  confirmShutdownInUmbrel,
  checkUpdatesInUmbrel,
} from "@/lib/umbrel-owner-actions";

export function UmbrelPowerCard({
  uptimeSeconds,
}: {
  uptimeSeconds: number | null;
}) {
  const uptime =
    uptimeSeconds === null
      ? "Unavailable"
      : Duration.format(Duration.seconds(Math.floor(uptimeSeconds / 60) * 60));
  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Power"
        description="Confirm a restart or shutdown in umbrelOS."
        icon={<Power className="size-4" />}
      />
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-sidebar-border/70 bg-background/25 p-4">
          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <Timer className="size-4 text-primary" /> Uptime
          </span>
          <span className="font-heading text-lg text-foreground tabular-nums">
            {uptime}
          </span>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={confirmRestartInUmbrel}>
            Restart device
          </Button>
          <Button variant="destructive" onClick={confirmShutdownInUmbrel}>
            Shut down device
          </Button>
        </div>
      </CardContent>
    </SurfaceCard>
  );
}

export function UmbrelUpdatesCard({ osVersion }: { osVersion: string | null }) {
  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Updates"
        description="Check for software updates and review the release before installing it in umbrelOS."
        icon={<RefreshCw className="size-4" />}
      />
      <CardContent className="space-y-4">
        {osVersion && (
          <div className="flex items-center justify-between border-t border-sidebar-border/70 pt-4">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Installed version
            </span>
            <span className="font-heading text-foreground">
              umbrelOS {osVersion}
            </span>
          </div>
        )}
        <Button variant="outline" onClick={checkUpdatesInUmbrel}>
          <RefreshCw className="size-4" /> Check for updates
        </Button>
      </CardContent>
    </SurfaceCard>
  );
}
