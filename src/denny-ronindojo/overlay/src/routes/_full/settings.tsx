import { createFileRoute } from "@tanstack/react-router";
import { Code, KeyRound, LockKeyhole, Settings } from "lucide-react";
import { MotionContainer, MotionItem } from "@/components/motion-wrapper";
import { buttonVariants } from "@/components/ui/button-variants";
import { CardContent } from "@/components/ui/card";
import { PageIntro } from "@/features/dashboard/_components/page-intro";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import { UmbrelActionCard } from "@/features/dashboard/_components/umbrel-action-card";
import { ChangePasswordForm } from "@/features/dashboard/settings/_components/change-password-form";

export const Route = createFileRoute("/_full/settings")({
  head: () => ({ meta: [{ title: "Settings | RoninDojo" }] }),
  component: Page,
});

function Page() {
  return (
    <MotionContainer className="space-y-6">
      <PageIntro
        title="Settings"
        description="RoninDojo account and device access."
        icon={<Settings className="size-5" />}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <MotionItem>
          <SurfaceCard>
            <SurfaceHeader
              title="RoninDojo password"
              icon={<LockKeyhole className="size-4" />}
            />
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </SurfaceCard>
        </MotionItem>
        <MotionItem>
          <UmbrelActionCard
            title="Umbrel terminal"
            description="Open the device terminal with your Umbrel owner account."
            icon={<KeyRound className="size-4" />}
            label="Open terminal"
            action="terminal"
          />
        </MotionItem>
      </div>
      <a
        href="/source.tgz"
        download
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <Code className="size-4" /> Download app source (AGPLv3)
      </a>
    </MotionContainer>
  );
}
