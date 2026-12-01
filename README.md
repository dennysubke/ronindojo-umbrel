# RoninDojo for Umbrel

This community port of RoninDojo for Umbrel includes the RoninUI dashboard and runs its own Dojo wallet backend, database and Tor pairing service. It connects to the Bitcoin node and Electrum indexer on your Umbrel and shares their blockchain and transaction index. You can install RoninDojo independently of the official Umbrel Dojo app, or run both on the same device.

## Install from Denny’s Umbrel App Store

Requires umbrelOS 2.0 or later.

1. Open **App Store → Community App Stores** on your Umbrel. If Denny’s store is already listed, open it. To add it, enter the store repository URL `https://github.com/dennysubke/dennys-umbrel-app-store`.
2. Select **RoninDojo** and choose **Install**. Use **Bitcoin Node** or **Bitcoin Knots** for Bitcoin and **electrs** or **Fulcrum** for Electrum. Configure both providers for the same Bitcoin network and let them synchronize. RoninDojo can use providers you already have installed.
3. Launch **RoninDojo** from the Umbrel desktop. Use the initial password shown in the Umbrel app details. You can change this password in RoninUI settings.
4. On **Overview**, select **Pairing info** on the Dojo card. Scan the QR code in a compatible wallet to connect it to this backend over Tor. First startup takes time while the backend initializes its database and creates its onion address.

If you already installed the port under its former app ID `denny-roninui`, back up that installation before switching. Umbrel treats `denny-ronindojo` as a separate app. Stop the old app before starting the new one because both use port 8470.

Each Dojo installation has its own wallet records, onion address and API credentials. Wallets already connected to another Dojo continue to use that backend. To move a wallet to this backend, use the wallet to scan the pairing code shown in RoninUI. Keep the pairing code private because it contains the wallet API credential.

The transaction broadcast tool always offers your own Dojo. On mainnet, it also offers mempool.space and Blockstream over Tor. When the Bitcoin app reports another network or its network setting is unavailable, the tool uses Dojo only.

## System controls

| Control | What happens on Umbrel |
| --- | --- |
| Device status | Shows CPU load, memory, uptime, network details and disk usage for the volume holding the app’s data. Temperature appears when a sensor is readable. Device model and software version come from umbrelOS when available. |
| Restart device, Shut down device | Opens the matching confirmation in umbrelOS. The device acts when its signed-in owner confirms. |
| Check for updates | Opens the umbrelOS update controls. The owner can check for an update, review its release notes and install it. RoninDojo app updates come through Denny’s store. |
| Logs | Opens the Umbrel log viewer for the selected service. |

RoninUI recognizes the standard LAN dashboard on a `.local` hostname or a private IP address. If you connect through a custom domain or Tor, enter your dashboard address when prompted. For Tor, use the onion address of the **Umbrel dashboard**. You can change the saved address on the System page. Device administration uses your Umbrel owner account.

## Source and verification

The port uses RoninUI v3.1.0, commit `ad6398b5b32838d54ff65365c32d666b60cb7797`. The release build verifies the upstream archive, applies the Umbrel changes, runs TypeScript checks, lint and tests, and packages the compiled interface and its runtime dependencies. The Store delivers this bundle with the app. A digest-pinned Node image runs it on AMD64 and ARM64. The running app serves the corresponding RoninUI source and its build recipe at `/source.tgz`. [Upstream source](https://git.ronindojo.io/Ronin/monorepo) · [AGPL-3.0 license](LICENSE)

The pinned Dojo 1.29.3 tracker includes a read-only override of `lib/bitcoind-rpc/rpc-client.js` for this port. Its startup check waits for a valid Bitcoin RPC response from either Bitcoin Core or Bitcoin Knots. The override ships as readable source in `denny-ronindojo/hooks/backend/bitcoin-rpc-client.js`.

To rebuild the store bundle, run this command from the repository root with Docker Buildx installed.

```sh
docker buildx build --target store-runtime --output type=local,dest=denny-ronindojo/hooks/runtime src/denny-ronindojo
```

Browser tests cover navigation to the Umbrel restart, shutdown and update controls. Installation and power operations on a physical Umbrel Home N150 still need hardware verification.
