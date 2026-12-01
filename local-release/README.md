# Install RoninUI on your Umbrel

You need a running **Dojo** app, terminal access to your Umbrel, and an account that can use its Docker daemon. The build uses Bash, Docker, Python 3 and curl. Allow disk space and internet access for the base images and packages. The upstream RoninUI source is included. The first build can take a while on a Raspberry Pi.

1. Copy the project to your Umbrel, open a terminal in the directory containing `local-release/` and `src/`, and run

   ```bash
   bash local-release/prepare.sh
   ```

2. Open **App Store → Community App Stores** on your Umbrel. Add `http://127.0.0.1:18548/store.git` and confirm. Umbrel reads this address on the device itself.
3. Open **RoninUI local**, install **RoninUI** and launch it from the desktop. Find the initial password in Umbrel’s app details. The local app listens on port **18471** and connects to your existing Dojo installation.

## How the local store works

The GitHub repository contains the build source. Use the store URL printed by the setup script when adding the app store on your device.

The script builds an image for your Umbrel’s architecture, starts a Docker registry at `127.0.0.1:18547` and serves a read-only Git repository at `127.0.0.1:18548`. Both services listen on the device’s loopback interface. Umbrel downloads the store files and the app image, pinned by its SHA-256 digest, through these services.

The store ID is `roninlocal` and the app ID is `roninlocal-roninui`. This gives the local build its own app directory and initial password. Your existing community stores can stay registered.

## Updating

Run the same command from the new version’s project directory. Umbrel picks up the new version on its next store refresh. Keep the local registry and Git server running for future installations and updates.

To use an image already built for your device, run `bash local-release/prepare.sh --image IMAGE:TAG` with its local image name and tag. This skips the RoninUI build step.

## Removing the local installation

Uninstall **RoninUI** from **RoninUI local** and remove the store in Umbrel. You can then remove the two helper containers with `docker rm -f roninui-local-store roninui-local-registry`. The volume `roninui-local-registry-data` holds the local images. To permanently delete those images, run `docker volume rm roninui-local-registry-data`.
