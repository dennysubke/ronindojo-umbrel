import {
  CheckCircle2,
  CircleAlert,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CardContent } from "@/components/ui/card";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import type { Events } from "@/lib/effect/data-emitter.server";
import { statusBadgeClasses } from "./overview-panel";

type Health = {
  label: string;
  detail: string;
  ready: boolean;
};

export function nodeHealth(
  chain: Events["blockchainInfo"] | null,
  dojo: Events["dojoStatus"] | null,
): Health {
  if (!chain)
    return {
      label: "Bitcoin Core unavailable",
      detail: "Waiting for a response from Umbrel’s Bitcoin node.",
      ready: false,
    };
  if (!dojo)
    return {
      label: "Dojo unavailable",
      detail: "Waiting for a response from the Dojo API.",
      ready: false,
    };
  if (chain.initialblockdownload)
    return {
      label: "Bitcoin Core is syncing",
      detail: "Blockchain validation is in progress.",
      ready: false,
    };
  if (dojo.blocks === null)
    return {
      label: "Tracker height unavailable",
      detail: "Dojo is waiting for its wallet database.",
      ready: false,
    };
  if (chain.blocks - dojo.blocks > 3)
    return {
      label: "Dojo is catching up",
      detail: "The tracker is indexing the latest blocks.",
      ready: false,
    };
  if (dojo.indexer.maxHeight === null)
    return {
      label: "Indexer status unavailable",
      detail: "Dojo has not reported its indexer height.",
      ready: false,
    };
  if (chain.blocks - dojo.indexer.maxHeight > 3)
    return {
      label: "Indexer is catching up",
      detail: "The indexer is processing the latest blocks.",
      ready: false,
    };
  return {
    label: "Core services are ready",
    detail: "Bitcoin Core, Dojo and the indexer report current block heights.",
    ready: true,
  };
}

export function NodeHealthCard({ health }: { health: Health }) {
  const healthTone = health.ready ? "good" : "warning";
  const healthBadgeLabel = health.ready ? "Healthy" : "Review";
  const displayedHealthLabel = health.label;
  const displayedHealthMessage = health.detail;
  return (
    <SurfaceCard className="h-full bg-card/[0.97]">
      <SurfaceHeader
        title="Node health"
        description="Core service state and the most important action signal."
        icon={<ShieldAlert className="size-4" />}
        action={
          <Badge variant="outline" className={statusBadgeClasses(healthTone)}>
            {healthBadgeLabel}
          </Badge>
        }
      />
      <CardContent className="flex flex-col gap-5">
        <div className="rounded-xl border border-primary/20 bg-primary/8 p-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Current state
          </p>
          <p className="mt-3 font-heading text-3xl leading-tight text-foreground">
            {displayedHealthLabel}
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {displayedHealthMessage}
          </p>
        </div>
      </CardContent>
    </SurfaceCard>
  );
}

export function AttentionCard({
  health,
  tor,
  storagePercent,
}: {
  health: Health;
  tor: Events["torHealth"] | null;
  storagePercent: number | null;
}) {
  const attentionItems: string[] = [];
  if (!health.ready) attentionItems.push(health.label);
  if (tor?.healthy === false)
    attentionItems.push("Dojo Tor connectivity check failed");
  if (tor?.healthy == null)
    attentionItems.push("Tor connectivity is unconfirmed");
  if (storagePercent === null)
    attentionItems.push("App data volume usage unavailable");
  else if (storagePercent >= 85)
    attentionItems.push(
      `App data volume is ${storagePercent.toFixed(0)}% used`,
    );

  return (
    <SurfaceCard className="h-full">
      <SurfaceHeader
        title="Attention"
        description="Items that may need operator review."
        icon={<ShieldCheck className="size-4" />}
        action={
          <Badge
            variant="outline"
            className={statusBadgeClasses(
              attentionItems.length === 0 ? "good" : "warning",
            )}
          >
            {attentionItems.length === 0 ? "Clear" : "Review"}
          </Badge>
        }
      />
      <CardContent>
        <div>
          {attentionItems.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-sidebar-border/70 bg-background/25 p-4 text-sm text-muted-foreground">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
              No active attention items.
            </div>
          ) : (
            attentionItems.map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 border-t border-sidebar-border/60 py-3 text-sm text-foreground"
              >
                <CircleAlert className="size-4 shrink-0 text-primary" />
                <span className="min-w-0">{item}</span>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </SurfaceCard>
  );
}
