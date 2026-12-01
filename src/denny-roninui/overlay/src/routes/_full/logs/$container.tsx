import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { UmbrelActionCard } from "@/features/dashboard/_components/umbrel-action-card";
import { isValidLogsParam, type LogsParam } from "@/lib/logs/params";
import { isUserAuthenticated } from "@/server/protected-entry.server";

import { getUmbrelAppIds } from "@/server/umbrel-app-ids.server";

const getLogSources = createServerFn({ method: "GET" }).handler(async () => {
  await isUserAuthenticated("/logs");
  return getUmbrelAppIds();
});

export const Route = createFileRoute("/_full/logs/$container")({
  beforeLoad: ({ params }) => {
    if (!isValidLogsParam(params.container)) throw notFound();
  },
  loader: () => getLogSources(),
  component: LogsPage,
});

function ownerForLog(
  name: LogsParam,
  apps: ReturnType<typeof getUmbrelAppIds>,
) {
  switch (name) {
    case "bitcoind":
      return apps.bitcoin;
    case "electrs":
    case "fulcrum":
      return apps.indexer;
    case "explorer":
    case "mempool_db":
    case "mempool_api":
    case "mempool_web":
      return "mempool";
    case "ronin-ui":
      return apps.roninui;
    default:
      return "dojo";
  }
}

function LogsPage() {
  const { container } = Route.useParams();
  if (!isValidLogsParam(container)) throw notFound();
  const apps = Route.useLoaderData();
  const { bitcoin, indexer, roninui } = apps;
  const selected = ownerForLog(container, apps);
  const owners = [
    {
      id: bitcoin,
      title: bitcoin === "bitcoin-knots" ? "Bitcoin Knots" : "Bitcoin node",
    },
    { id: "dojo", title: "Dojo" },
    { id: indexer, title: indexer === "fulcrum" ? "Fulcrum" : "Electrs" },
    { id: "mempool", title: "Mempool" },
    { id: roninui, title: "RoninUI" },
  ];
  const sorted = [
    ...owners.filter((app) => app.id === selected),
    ...owners.filter((app) => app.id !== selected),
  ];
  return (
    <MotionContainer className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
      {sorted.map(({ id, title }) => (
        <MotionItem key={id}>
          <UmbrelActionCard
            title={title}
            description={`Current container output for ${title}.`}
            label="Open logs"
            action={{ appLogs: id }}
          />
        </MotionItem>
      ))}
    </MotionContainer>
  );
}
