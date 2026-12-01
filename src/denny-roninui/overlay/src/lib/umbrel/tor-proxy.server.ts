import { Config, Effect } from "effect";

export const umbrelTorProxyUrl = Config.all({
  host: Config.String("TOR_PROXY_IP"),
  port: Config.Number("TOR_PROXY_PORT"),
}).pipe(Effect.map(({ host, port }) => `socks5h://${host}:${port}`));
