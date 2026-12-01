import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import {
  Activity,
  Bitcoin,
  FileText,
  RadioTower,
  ShieldAlert,
} from "lucide-react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import { UmbrelActionCard } from "@/features/dashboard/_components/umbrel-action-card";
import { isUserAuthenticated } from "@/server/protected-entry.server";

import { getUmbrelAppIds } from "@/server/umbrel-app-ids.server";

const getAppIds = createServerFn({ method: "GET" }).handler(async () => {
  await isUserAuthenticated("/troubleshooting");
  return getUmbrelAppIds();
});

export const Route = createFileRoute("/_full/troubleshooting")({
  loader: () => getAppIds(),
  head: () => ({ meta: [{ title: "Troubleshooting | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const { bitcoin, indexer, roninui } = Route.useLoaderData();
  return (
    <MotionContainer className="space-y-6">
      <PageIntro
        title="Troubleshooting"
        description="Diagnose services using their logs on umbrelOS."
        icon={<ShieldAlert className="size-5" />}
      />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
        <MotionItem>
          <UmbrelActionCard
            title="Bitcoin node"
            description="Inspect node startup and blockchain synchronization."
            icon={<Bitcoin className="size-4" />}
            label="Open Bitcoin logs"
            action={{ appLogs: bitcoin }}
          />
        </MotionItem>
        <MotionItem>
          <UmbrelActionCard
            title="Dojo tracker and Tor"
            description="Inspect wallet indexing and network connectivity."
            icon={<Activity className="size-4" />}
            label="Open Dojo logs"
            action={{ appLogs: roninui }}
          />
        </MotionItem>
        <MotionItem>
          <UmbrelActionCard
            title={indexer === "fulcrum" ? "Fulcrum" : "Electrs"}
            description="Check the Electrum server selected for your Dojo."
            icon={<RadioTower className="size-4" />}
            label="Open indexer logs"
            action={{ appLogs: indexer }}
          />
        </MotionItem>
        <MotionItem>
          <UmbrelActionCard
            title="Device diagnostics"
            description="Inspect the operating system logs for your Umbrel."
            icon={<FileText className="size-4" />}
            label="Open system logs"
            action="system-logs"
          />
        </MotionItem>
      </div>
    </MotionContainer>
  );
}
