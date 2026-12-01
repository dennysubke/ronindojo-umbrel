#!/usr/bin/env bash
set -euo pipefail

# Run on the Umbrel host. All distribution endpoints bind to its loopback
# interface. No service is exposed to the LAN, Tor, or the public internet.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="${RONINUI_PROJECT_ROOT:-$(cd "$here/.." && pwd)}"
template="$root/denny-roninui"
source_dir="$root/src/denny-roninui"
test -f "$template/umbrel-app.yml" || { echo "Missing $template/umbrel-app.yml" >&2; exit 1; }
image=""
if [[ $# == 2 && $1 == --image ]]; then
  image="$2"
elif [[ $# != 0 ]]; then
  echo "Usage: $0 [--image PREBUILT_LOCAL_IMAGE]" >&2
  exit 2
fi
docker info >/dev/null

registry='127.0.0.1:18547'
registry_name=roninui-local-registry
store_name=roninui-local-store
service_label=org.ronindojo.umbrel-local-service
managed_container() {
  local name=$1
  if ! docker container inspect "$name" >/dev/null 2>&1; then return 1; fi
  if [[ "$(docker inspect --format "{{ index .Config.Labels \"$service_label\" }}" "$name")" != "$name" ]]; then
    echo "Container name already in use: $name" >&2
    exit 1
  fi
}
# Check names before building or changing anything.
for name in "$registry_name" "$store_name"; do
  managed_container "$name" || true
done

if [[ -z "$image" ]]; then
  image=roninui-local-build:current
  docker build --tag "$image" "$source_dir"
fi
image_id="$(docker image inspect --format '{{.Id}}' -- "$image")"
[[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]]
target="$registry/roninui:build-${image_id:7:16}"

if managed_container "$registry_name"; then
  docker start "$registry_name" >/dev/null
else
  docker run --detach --name "$registry_name" --label "$service_label=$registry_name" \
    --restart unless-stopped --publish 127.0.0.1:18547:5000 \
    --volume roninui-local-registry-data:/var/lib/registry \
    registry:3.0.0@sha256:6c5666b861f3505b116bb9aa9b25175e71210414bd010d92035ff64018f9457e >/dev/null
fi
curl --noproxy '*' --retry 15 --retry-all-errors --retry-delay 1 --max-time 4 -fsS "http://$registry/v2/" >/dev/null
docker tag "$image" "$target"
docker push "$target"
# Pin the manifest served for this build tag (the config ID is a different digest).
registry_digest="$(curl --noproxy '*' -fsSI \
  -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json' \
  "http://$registry/v2/roninui/manifests/${target##*:}" | \
  awk 'tolower($1)=="docker-content-digest:" {gsub(/\r/,"",$2); print $2}')"
[[ "$registry_digest" =~ ^sha256:[0-9a-f]{64}$ ]] || {
  echo "Could not resolve the local registry manifest digest" >&2
  exit 1
}
image_ref="$registry/roninui@$registry_digest"

work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
python3 "$here/render-store.py" "$template" "$work/store" "$image_ref"
cp "$here/serve-store.mjs" "$work/"
cp "$here/Store.Dockerfile" "$work/Dockerfile"
store_image="roninui-local-store:${image_id:7:16}"
docker build --tag "$store_image" "$work"
if managed_container "$store_name"; then
  docker rm -f "$store_name" >/dev/null
fi
docker run --detach --name "$store_name" --label "$service_label=$store_name" \
  --restart unless-stopped --read-only --cap-drop ALL --security-opt no-new-privileges \
  --user 1000:1000 --pids-limit 64 --memory 128m \
  --publish 127.0.0.1:18548:18080 "$store_image" >/dev/null
store_url='http://127.0.0.1:18548/store.git'
curl --noproxy '*' --retry 15 --retry-all-errors --retry-delay 1 --max-time 4 -fsS \
  "$store_url/info/refs?service=git-upload-pack" > /dev/null
printf '\nLocal image: %s\nCommunity App Store URL: %s\n' "$image_ref" "$store_url"
printf 'Add this URL in the Umbrel App Store and install RoninUI from “RoninUI local”.\n'
