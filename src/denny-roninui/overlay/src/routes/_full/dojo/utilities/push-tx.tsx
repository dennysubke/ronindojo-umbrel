import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import Link from "@/components/router-link";
import { buttonVariants } from "@/components/ui/button-variants";
import { CardContent } from "@/components/ui/card";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import { SurfaceCard } from "@/features/dashboard/_components/surface-card";
import { PushTxForm } from "@/features/dashboard/tools/push-tx/_components/push-tx-form";
import { useEventData } from "@/lib/sse-store";
import { loadPageData } from "@/server/page-data/_full.dojo.utilities.push-tx.server";

const getPageData = createServerFn({ method: "GET" }).handler(async () =>
  loadPageData(),
);

export const Route = createFileRoute("/_full/dojo/utilities/push-tx")({
  loader: () => getPageData(),
  head: () => ({ meta: [{ title: "Dojo Utilities - Push TX | RoninDojo" }] }),
  component: Page,
});

function Page() {
  const initialData = Route.useLoaderData();
  const ronindojoHealth = useEventData(
    "ronindojoHealth",
    initialData.ronindojoHealth,
  );
  const torHealth = useEventData("torHealth", initialData.torHealth);
  return (
    <MotionContainer className="space-y-6">
      <PageIntro
        title="Push TX"
        description={
          initialData.publicBroadcastsEnabled
            ? "Broadcast a raw Bitcoin transaction through your Dojo or a public API over Tor."
            : "Broadcast a raw Bitcoin transaction through your Dojo on its configured network."
        }
        action={
          <Link href="/dojo" className={buttonVariants({ variant: "outline" })}>
            Back to Dojo
          </Link>
        }
      />
      <MotionItem>
        <SurfaceCard className="relative">
          <CardContent className="pt-6">
            <PushTxForm
              publicBroadcastsEnabled={initialData.publicBroadcastsEnabled}
              torHealth={torHealth}
              dojoAvailable={
                ronindojoHealth === "OK" || ronindojoHealth === null
              }
            />
          </CardContent>
        </SurfaceCard>
      </MotionItem>
    </MotionContainer>
  );
}
