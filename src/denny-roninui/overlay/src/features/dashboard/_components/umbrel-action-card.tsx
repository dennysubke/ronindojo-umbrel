import { ExternalLink } from "lucide-react";
import { useCallback, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  SurfaceCard,
  SurfaceHeader,
} from "@/features/dashboard/_components/surface-card";
import { openUmbrelSystem } from "@/lib/umbrel-system-links";

type Props = {
  title: string;
  description: string;
  label: string;
  action: Parameters<typeof openUmbrelSystem>[0];
  icon?: ReactNode;
};

export function UmbrelActionCard({
  title,
  description,
  label,
  action,
  icon,
}: Props) {
  const openAction = useCallback(() => openUmbrelSystem(action), [action]);
  return (
    <SurfaceCard className="flex h-full flex-col">
      <SurfaceHeader title={title} description={description} icon={icon} />
      <CardContent className="mt-auto">
        <Button type="button" size="sm" variant="outline" onClick={openAction}>
          <ExternalLink className="size-4" /> {label}
        </Button>
      </CardContent>
    </SurfaceCard>
  );
}
