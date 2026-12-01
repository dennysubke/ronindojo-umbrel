#!/bin/sh
set -eu

project=$(CDPATH= cd -- "${1:?Usage: offer-source.sh UPSTREAM_UI}" && pwd)
recipe=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

node "$recipe/third-party-notices.mjs" "$project"
mkdir -p "$stage/roninui"
# Copy only build inputs, including the matching ports, tests and packaging scripts.
tar -C "$project" --exclude=node_modules --exclude=.output --exclude=.tanstack \
  --exclude=./public/source.tgz --exclude=./tsconfig.tsbuildinfo --exclude=./.git \
  -cf "$stage/project.tar" .
tar -C "$stage/roninui" -xf "$stage/project.tar"
cp "$recipe/LICENSE" "$stage/LICENSE"
cp -R "$recipe" "$stage/build-recipe"
tar -C "$stage" --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner \
  -cf "$stage/source.tar" LICENSE roninui build-recipe
gzip -n -9 -c "$stage/source.tar" > "$project/public/source.tgz"
