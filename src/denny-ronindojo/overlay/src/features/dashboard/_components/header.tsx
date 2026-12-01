import {
  ChevronDown,
  CircleUserRound,
  LogOut,
  Power,
  RotateCcw,
} from "lucide-react";
import { useCallback } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { handleSignOut } from "@/lib/actions/auth";
import type { RoninDojoHealth } from "@/lib/data/ronindojo-status.server";
import type { Events } from "@/lib/effect/data-emitter.server";
import {
  confirmRestartInUmbrel,
  confirmShutdownInUmbrel,
} from "@/lib/umbrel-owner-actions";
import { HealthIndicator } from "./health-indicator";
import { RoninDojoUpdateIndicator } from "./ronindojo-update-indicator";
import { TaskIndicator } from "./task-indicator";
import { TorAddressButton } from "./tor-address-button";

type Props = {
  dojoUpgradeInProgressData: boolean | null;
  dockerPruneInProgressData: boolean | null;
  ronindojoHealthData: RoninDojoHealth | null;
  ronindojoUpdateStatusData: Events["ronindojoUpdateStatus"] | null;
  ronindojoTorAddressData: string | null;
};

type HeaderMenuProps = {
  compact?: boolean;
};

export function HeaderMenu({ compact = false }: HeaderMenuProps) {
  const handleMenuSignOut = useCallback(() => {
    return handleSignOut().then(() => window.location.replace("/sign-in"));
  }, []);

  return (
    <DropdownMenu>
      {compact ? (
        <DropdownMenuTrigger
          aria-label="Open user menu"
          className="inline-flex size-9 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-white/72 transition-colors hover:border-primary/20 hover:bg-white/[0.06] hover:text-white"
        >
          <CircleUserRound className="size-6" />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/72 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white">
          <CircleUserRound className="size-4" />
          <span>RoninDojo</span>
          <ChevronDown className="size-4" />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={confirmRestartInUmbrel}>
            <RotateCcw className="size-4" />
            Restart device
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={confirmShutdownInUmbrel}
            variant="destructive"
          >
            <Power className="size-4" />
            Shut down device
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleMenuSignOut} variant="destructive">
            <LogOut className="size-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Header(props: Props) {
  return (
    <header className="hidden h-16 items-center justify-between border-b border-white/10 bg-sidebar/72 px-8 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-2">
        <HealthIndicator ronindojoHealthData={props.ronindojoHealthData} />
        <TaskIndicator
          dojoUpgradeInProgressData={props.dojoUpgradeInProgressData}
          dockerPruneInProgressData={props.dockerPruneInProgressData}
        />
        <RoninDojoUpdateIndicator />
      </div>

      <div className="flex items-center gap-2">
        <TorAddressButton
          torAddress={props.ronindojoTorAddressData}
          label="Onion access"
          variant="outline"
          size="sm"
        />
        <HeaderMenu />
      </div>
    </header>
  );
}
