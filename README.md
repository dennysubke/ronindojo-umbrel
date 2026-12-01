# RoninUI for Umbrel

Run the original RoninUI 3.1.0 dashboard alongside the official **Dojo** app on Umbrel. RoninUI shares Dojo’s Bitcoin node, Electrum indexer and wallet pairing address. Adding the dashboard requires no second blockchain download. Wallets already paired with this Dojo installation keep their connection.

## Getting started

Install **Dojo** from the Umbrel App Store and configure its dependencies. Some dashboard values will appear only after the node and indexer have synced. Follow the [local installation guide](local-release/README.md) to build the app on your Umbrel and install it from a private store on the device. The first build downloads the base images and package dependencies.

Open RoninUI from the Umbrel desktop. Use the initial app password shown in Umbrel’s app details. You can change it in RoninUI settings.

The transaction tool always offers your own Dojo. When the Bitcoin app reports mainnet, it also offers mempool.space and Blockstream over Tor. On other networks, or when the network setting is unavailable, the tool uses Dojo only.

## System controls

| Control | What happens on Umbrel |
| --- | --- |
| Device status | Shows CPU load, memory, uptime, network details and disk usage for the volume holding the app’s data. Temperature appears when a sensor is readable. Device model and OS version come from umbrelOS. |
| Restart and shut down | Opens the matching confirmation dialog in the Umbrel dashboard. The device acts when its signed-in owner confirms. |
| Check for updates | Opens the umbrelOS software update screen, where the owner can review release notes and install an update. RoninUI receives its own updates through the app store. |
| Logs | Opens the Umbrel logs for the selected service. |

When you access RoninUI directly over your LAN, it detects the dashboard address on the same host. The local test app uses port `18471`. The standard store template uses `8470`. When accessing the app through Tor or a custom reverse proxy, enter your Umbrel dashboard address when prompted. RoninUI remembers it in that browser. For Tor, use the onion address of the **Umbrel dashboard**. Device administration uses your Umbrel account.

For maintenance tasks such as managing SSH keys, RoninUI links to the controls provided by Umbrel. Diagnostics and service settings depend on the apps installed on your device.

## Source and verification

The port follows [RoninDojo/RoninUI](https://git.ronindojo.io/Ronin/monorepo) tag `v3.1.0`, commit `ad6398b5b32838d54ff65365c32d666b60cb7797`. The source archive contains the unchanged upstream UI. The Docker build verifies its SHA-256 checksum, applies the files in `src/denny-roninui/overlay`, runs the TypeScript checks and tests, and builds the application. The running app serves its complete corresponding source and build recipe at `/source.tgz`. See the [AGPL-3.0 license](LICENSE).

The production build, sign-in flow, dashboard pages and navigation to all three system actions passed local testing in Chromium. Transport tests used local Dojo and Bitcoin test services. Installation and power controls on a physical Umbrel Home still need hardware verification.
