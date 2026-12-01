import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Bitcoin, FileText } from "lucide-react";
import { useCallback } from "react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import Link from "@/components/router-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import { BitcoinCoreDetails } from "@/features/dashboard/bitcoin-core/_components/bitcoin-core-details";
import { BitcoinCorePairingDialog } from "@/features/dashboard/bitcoin-core/_components/bitcoin-core-pairing-dialog";
import { openUmbrelSystem } from "@/lib/umbrel-system-links";
import { loadPageData } from "@/server/page-data/_full.bitcoin-core.server";

const getPageData = createServerFn({ method: "GET" }).handler(async () =>
  loadPageData(),
);

const pageQuery = () =>
  queryOptions({
    queryKey: ["page-data", "_full.bitcoin-core"],
    queryFn: () => getPageData(),
    staleTime: 30_000,
  });

export const Route = createFileRoute("/_full/bitcoin-core")({
  loader: ({ context }) =>
    context.queryClient.query({ ...pageQuery(), staleTime: "static" }),
  head: () => ({ meta: [{ title: "Bitcoin Core | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const { bitcoinCoreData, bitcoinAppId, initialNow } =
    useSuspenseQuery(pageQuery()).data;
  const openSettings = useCallback(
    () => openUmbrelSystem({ appSettings: bitcoinAppId }),
    [bitcoinAppId],
  );
  return (
    <MotionContainer className="flex flex-col gap-6">
      <PageIntro
        title="Bitcoin Core"
        description="Node runtime state, chain sync, mempool load, recent blocks, and current fee targets."
        icon={<Bitcoin className="size-5" />}
        badges={
          <Badge variant="outline">
            Version {bitcoinCoreData.bitcoinVersion}
          </Badge>
        }
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Link
              href="/logs/bitcoind"
              className={buttonVariants({ variant: "outline" })}
            >
              <FileText className="size-4" />
              Bitcoin Core logs
            </Link>
            <BitcoinCorePairingDialog
              onionAddress={bitcoinCoreData.bitcoinCoreOnionAddress}
            />
            <Button variant="outline" onClick={openSettings}>
              Bitcoin Core settings
            </Button>
          </div>
        }
      />

      <MotionItem>
        <BitcoinCoreDetails
          blockchainInfoData={bitcoinCoreData.blockchainInfoData}
          mempoolInfoData={bitcoinCoreData.mempoolInfoData}
          lastBlocksData={bitcoinCoreData.lastBlocksData}
          currentFeesData={bitcoinCoreData.currentFeesData}
          containerState={bitcoinCoreData.containerState}
          containerStatus={bitcoinCoreData.containerStatus}
          initialNow={initialNow}
        />
      </MotionItem>
    </MotionContainer>
  );
}
