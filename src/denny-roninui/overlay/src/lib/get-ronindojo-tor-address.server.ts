import { Config, Effect } from "effect";

// This is the Umbrel app-proxy onion for the dashboard. The independent Dojo
// wallet onion is read from the bundled gateway when generating wallet QR codes.
export const getRoninDojoTorAddressData = Config.String(
  "UMBREL_RONINUI_ONION",
).pipe(
  Effect.map((hostname) =>
    /^[a-z2-7]{56}\.onion$/.test(hostname) ? `http://${hostname}` : null,
  ),
  Effect.orElseSucceed(() => null),
);
