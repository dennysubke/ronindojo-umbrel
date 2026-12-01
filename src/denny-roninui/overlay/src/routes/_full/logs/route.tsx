import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { MotionItemStandalone } from "@/components/motion-wrapper";
import { PageIntro } from "@/features/dashboard/_components/page-intro";

export const Route = createFileRoute("/_full/logs")({
  head: () => ({ meta: [{ title: "Logs | RoninDojo" }] }),
  component: LogsLayout,
});

function LogsLayout() {
  return (
    <div className="flex h-full flex-col space-y-6">
      <MotionItemStandalone variant="top">
        <PageIntro
          title="Logs"
          description="Read service logs with your Umbrel account."
          icon={<FileText className="size-5" />}
        />
      </MotionItemStandalone>
      <Outlet />
    </div>
  );
}
