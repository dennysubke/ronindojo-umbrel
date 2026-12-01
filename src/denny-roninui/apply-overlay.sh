#!/bin/sh
set -eu

# The argument is the upstream roninui/ project. Keep the upstream tree
# intact elsewhere so the port can be assembled from the pinned release.
package_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
upstream_ui=${1:?Usage: apply-overlay.sh path/to/roninui}
test -f "$upstream_ui/src/router.tsx"
cp -R "$package_dir/overlay/." "$upstream_ui/"
