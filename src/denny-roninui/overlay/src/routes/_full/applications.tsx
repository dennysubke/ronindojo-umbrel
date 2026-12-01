import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { AppWindow } from "lucide-react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import { BlockExplorerCard } from "@/features/dashboard/overview/_components/block-explorer-card";
import { ElectrumServerCard } from "@/features/dashboard/overview/_components/electrum-server-card";
import { loadPageData } from "@/server/page-data/_full.applications.server";

const getPageData = createServerFn({ method: "GET" }).handler(async () =>
  loadPageData(),
);

export const Route = createFileRoute("/_full/applications")({
  loader: () => getPageData(),
  head: () => ({ meta: [{ title: "Applications | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const { appData } = Route.useLoaderData();
  return (
    <MotionContainer className="space-y-6">
      <PageIntro
        title="Applications"
        description="Explorer and Electrum access, wallet pairing, and service logs."
        icon={<AppWindow className="size-5" />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <MotionItem>
          <ElectrumServerCard
            blockchainInfoData={appData.blockchainInfoData}
            dojoStatusData={appData.dojoStatusData}
            initialServerType={appData.initialServerType}
            localAddress={appData.localAddress}
            logHref={
              appData.initialServerType === "Fulcrum"
                ? "/logs/fulcrum"
                : "/logs/electrs"
            }
            torAddress={appData.indexerTorAddress}
            electrsVersion={appData.versions.DOJO_ELECTRS_VERSION_TAG}
            fulcrumVersion={appData.versions.DOJO_FULCRUM_VERSION_TAG}
          />
        </MotionItem>

        {appData.mempoolInstalled && (
          <MotionItem>
            <BlockExplorerCard
              explorerType={appData.blockExplorerType}
              logHref="/logs/explorer"
              onionUrl={appData.blockExplorerOnionUrl}
              btcRpcExplorerVersion={appData.versions.DOJO_EXPLORER_VERSION_TAG}
              mempoolSpaceVersion={appData.versions.MEMPOOL_WEB_VERSION_TAG}
            />
          </MotionItem>
        )}
      </div>
    </MotionContainer>
  );
}
