import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkUpdatesInUmbrel } from "@/lib/umbrel-owner-actions";

export function RoninDojoUpdateIndicator() {
  return (
    <Button size="sm" variant="ghost" onClick={checkUpdatesInUmbrel}>
      <RefreshCw className="size-4" />
      Software updates
    </Button>
  );
}
