import { NodeServices } from "@effect/platform-node";
import { ConfigProvider, Layer, ManagedRuntime } from "effect";

import { bitcoindLayer } from "@/lib/data/bitcoind.server";
import { cpuTemperatureInfoLayer } from "@/lib/data/cpu-temperature.server";
import { currentLoadInfoLayer } from "@/lib/data/current-load.server";
import { dojoLayer } from "@/lib/data/dojo.server";
import { fileSystemSizeInfoLayer } from "@/lib/data/file-system.server";
import { memInfoLayer } from "@/lib/data/memory.server";
import { rebootRequiredLayer } from "@/lib/data/reboot-required.server";
import { ronindojoStatusLayer } from "@/lib/data/ronindojo-status.server";
import { torHealthLayer } from "@/lib/data/tor-health.server";
import { uptimeInfoLayer } from "@/lib/data/uptime.server";
import { DojoVersionsService } from "@/lib/data/versions.server";
import { BitcoinRpc } from "@/lib/effect/bitcoin-rpc/bitcoin-rpc-client.server";
import { Boltzmann } from "@/lib/effect/boltzmann/boltzmann-pool.server";
import { ConfigService } from "@/lib/effect/config.server";
import { PubSubService } from "@/lib/effect/data-emitter.server";
import { DockerPrune } from "@/lib/effect/docker-prune.server";
import { DockerLayer } from "@/lib/effect/docker.server";
import { DojoApiLayer } from "@/lib/effect/dojo-api/dojo-api.server";
import { JWTService } from "@/lib/effect/jwt.server";
import { Paths } from "@/lib/effect/paths.server";
import { PublicPushTxApiLayer } from "@/lib/effect/public-push-tx-api.server";

const DataLayer = Layer.mergeAll(
  currentLoadInfoLayer,
  memInfoLayer,
  cpuTemperatureInfoLayer,
  uptimeInfoLayer,
  fileSystemSizeInfoLayer,
  bitcoindLayer,
  dojoLayer,
  ronindojoStatusLayer,
  rebootRequiredLayer,
  torHealthLayer,
);

const RuntimeLayer = Layer.mergeAll(DataLayer, JWTService.layer).pipe(
  Layer.provideMerge(DojoApiLayer),
  Layer.provideMerge(PublicPushTxApiLayer),
  Layer.provideMerge(DockerLayer),
  Layer.provideMerge(DockerPrune.layer),
  Layer.provideMerge(BitcoinRpc),
  Layer.provideMerge(Boltzmann),
  Layer.provideMerge(DojoVersionsService.layer),
  Layer.provideMerge(Paths.layer),
  Layer.provideMerge(PubSubService.layer),
  Layer.provideMerge(ConfigService.layer),
  Layer.provide(ConfigProvider.layer(ConfigProvider.fromEnv())),
  Layer.provideMerge(NodeServices.layer),
);

const makeRuntime = () => {
  const runtime = ManagedRuntime.make(RuntimeLayer);

  // cleanup
  process.on("SIGINT", () => runtime.dispose());
  process.on("SIGTERM", () => runtime.dispose());

  return runtime;
};

declare global {
  var __roninUiEffectRuntime: ReturnType<typeof makeRuntime> | undefined;
}

globalThis.__roninUiEffectRuntime ??= makeRuntime();

export const effectRuntime = globalThis.__roninUiEffectRuntime;
