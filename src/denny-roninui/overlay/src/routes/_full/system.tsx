import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Cpu } from "lucide-react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import { SystemMetricCards } from "@/features/dashboard/system/_components/system-metric-cards";
import {
  UmbrelPowerCard,
  UmbrelUpdatesCard,
} from "@/features/dashboard/system/_components/umbrel-system-actions";
import { loadPageData } from "@/server/page-data/_full.system.server";

const getPageData = createServerFn({ method: "GET" }).handler(() =>
  loadPageData(),
);

export const Route = createFileRoute("/_full/system")({
  loader: () => getPageData(),
  head: () => ({ meta: [{ title: "System | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const snapshot = Route.useLoaderData();
  const metrics = useQuery({
    queryKey: ["umbrel", "system", "metrics"],
    queryFn: () => getPageData(),
    initialData: snapshot,
    staleTime: 5000,
    refetchInterval: 10000,
  });

  return (
    <MotionContainer className="flex flex-col gap-6">
      <PageIntro
        title="System"
        description="Device resource details, update management, and power controls."
        icon={<Cpu className="size-5" />}
      />
      {metrics.isError && (
        <p role="status" className="text-sm text-destructive">
          Host metrics could not be refreshed. Showing the last reading.
        </p>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <MotionItem>
          <UmbrelUpdatesCard osVersion={metrics.data.osVersion} />
        </MotionItem>
        <MotionItem>
          <UmbrelPowerCard uptimeSeconds={metrics.data.uptimeSeconds} />
        </MotionItem>
        <MotionItem className="lg:col-span-2">
          <SystemMetricCards host={metrics.data} />
        </MotionItem>
      </div>
    </MotionContainer>
  );
}
